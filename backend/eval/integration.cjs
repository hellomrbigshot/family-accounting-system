// 仅在自行启动的临时 MongoDB 上运行。固定模型输出，其余控制器、过滤和分页均走真实实现。
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {spawn}=require('node:child_process')
const mongoose=require('mongoose')
const {ObjectId}=mongoose.Types
const {Category}=require('../src/models/category')
const {Tag}=require('../src/models/tag')
const {Expense}=require('../src/models/expense')
const {assistant}=require('../src/controllers/assistant')
const {analyzeLedger}=require('../src/controllers/ledger')
const {getExpenses}=require('../src/controllers/expense')
const client=require('../src/services/deepseek/client')
require('../src/services/ledger/plan').todayInShanghai=()=>'2026-12-22'
const categories=['餐饮','交通','购物','房租']
const user={_id:String(new ObjectId()),roomNumber:'synthetic'}
const other={_id:String(new ObjectId()),roomNumber:'other'}
const aliases=new Map()
const ids=list=>list.map(id=>aliases.get(String(id))).join('')
const data=require('./fixture.cjs')
async function invoke(fn,body,query={},owner=user) {
 let result,status=200
 await fn({user:owner,body,query},{status(n){status=n;return this},json(r){result=r}})
 assert.equal(status,200,JSON.stringify(result))
 return result
}
const year={start:'2026-01-01',end:'2026-12-22',group:'category',metric:'total'}
const meal={category:'餐饮'},gt=value=>({amount:{op:'gt',value}})
const top={metric:'entries',limit:3,order:'desc'}
const monthly={...top,partition:'month'}
const base={...year,...top,where:{all:[meal,gt(100)]}}
const cases=[
 ['今年消费多少、几笔',{},'ABCDEFGHIJ',365002],
 ['今年逐月支出',{group:'month'},'ABCDEFGHIJ',365002,[210001,135001,20000]],
 ['今年100到500的支出',{where:{between:[100,500]}},'ABFHI',102000],
 ['昨天和今天合计',{start:'2026-12-21'},'IJ',20000],
 ['今年打车和餐饮合计',{where:{any:[{memo:'打车'},meal]}},'ABEFGIJ',205001],
 ['今年每月最大三笔',monthly,'DCBEFHIJ',350002],
 ['今年星巴克超过50块的有几笔',{metric:'count',where:{all:[{memo:'星巴克'},gt(50)]}},'C',50001],
 ['今年上半年单笔破千的账单',{metric:'entries',end:'2026-06-30',where:gt(1000)},'E',100001],
 ['今年餐饮占比',{share:'all',where:meal},'AEFGI',147001,40.3],
 ['交通也算进去',[{op:'includeCategory',value:'交通'}],'EBF',170001],
 ['门槛调到两百',[{op:'threshold',value:200}],'E',100001],
 ['换到上个季度看看',[{op:'period',value:['2026-07-01','2026-09-30']}],'',0],
 ['按从低到高排',[{op:'order',value:'asc'}],'IFE',132001],
 ['不限定吃的了',[{op:'category',value:'clear'}],'EDC',250002],
 ['今年消费合计超过1000元的月份',{group:'month',having:gt(1000).amount},'ABCDEFGH',345002,[210001,135001]],
 ['今年除去房租每月最高三笔',{...monthly,where:{not:{category:'房租'}}},'CBAEFHIJ',260002],
 ['今年最高和最低各三笔',{metric:'entries',both:true,limit:3},'EDCGJH',273002],
 ['今年笔均',{metric:'average'},'ABCDEFGHIJ',365002,36500],
 ['今年额外支出占全年支出多少',{share:'all',where:{extra:true}},'C',50001,13.7],
 ['今年金额超过500元的支出占全年多少',{share:'all',where:gt(500)},'CDE',250002,68.5],
 ['今年月均',{metric:'monthlyAverage'},'ABCDEFGHIJ',365002,30417]
]
async function run(){
 const cats=await Category.insertMany(categories.map(name=>({name,type:'expense',roomNumber:user.roomNumber})))
 const tag=await Tag.create({name:'出差',roomNumber:user.roomNumber})
 for(const [id,date,amount,index,description] of data) {
  const e=await Expense.create({userId:id==='X'?other._id:user._id,category:cats[index]._id,description,amount,
   date:(id==='K'?'2025-':'2026-')+date,tags:id==='B'?[tag._id]:[],isExtra:id==='C'})
  aliases.set(String(e._id),id)
 }
 for(const [i,[text,patch,expected,total,extra]] of cases.entries()){
  const raw={version:2,action:'query',...(Array.isArray(patch)?{mode:'refine',changes:patch}:{mode:'new',plan:{...year,...patch}})}
  client.deepseekChat=async body=>({choices:[{message:{content:JSON.stringify(JSON.parse(body.messages[1].content).candidate?{ok:true}:raw)}}]})
  const q=await invoke(assistant,{text,categories,readOnly:true,previous:Array.isArray(patch)?{plan:base}:undefined})
  assert.equal(q.action,'query',text+JSON.stringify(q))
  const r=await invoke(analyzeLedger,q)
  assert.equal(r.total,total,text)
  assert.equal(r.count,expected.length)
  const sorted=s=>[...s].sort().join('')
  assert.equal(sorted(ids(r.ids)),sorted(expected))
  if(q.plan.metric==='entries') assert.equal(ids(r.rows.flatMap(row=>row.ids)),expected)
  if(q.plan.share) assert.equal(Number((100*r.total/r.denominator).toFixed(1)),extra)
  else if(Array.isArray(extra)) assert.deepEqual(r.rows.map(row=>row.value),extra)
  else if(extra) assert.equal(r.mean,extra)
  const all=[]
  for(let page=1;page<=Math.max(1,Math.ceil(r.count/3));page++){
   const detail=await invoke(getExpenses,{},{entryIds:r.ids,page:String(page),pageSize:'3'})
   assert.equal(Math.round(detail.summary.totalAmount*100),total)
   all.push(...detail.list.map(e=>e.id))
  }
  assert.equal(sorted(ids(all)),sorted(expected))
  for(const row of r.rows){
   const detail=await invoke(getExpenses,{},{entryIds:row.ids,page:'1'})
   assert.equal(sorted(ids(detail.list.map(e=>e.id))),sorted(ids(row.ids)))
  }
  console.log(i===20?'D18月均':'D'+String(i+1).padStart(2,'0'),text,total)
 }
}
async function main(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ledger-'))
 const db=spawn('mongod',['--dbpath',dir,'--bind_ip','127.0.0.1','--port','0','--nounixsocket'])
 try {
  const port=await new Promise((resolve,reject)=>{
   db.once('error',reject)
   db.once('exit',()=>reject(Error('临时数据库启动失败')))
   db.stdout.on('data',b=>{
    const match=String(b).match(/Waiting for connections.*?"port":(\d+)/)
    if(match) resolve(match[1])
   })
  })
  await mongoose.connect('mongodb://127.0.0.1:'+port+'/synthetic')
  await run()
 } finally {
  await mongoose.disconnect()
  if(db.kill()) await new Promise(resolve=>db.once('exit',resolve))
  fs.rmSync(dir,{recursive:true,force:true})
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
