import { execute } from '../services/ledger/engine'
import { analyzeLedger } from './ledger'
import { assistant } from './assistant'
import { deepseekChat } from '../services/deepseek/client'

jest.mock('../services/deepseek/client')
jest.mock('../models/expense',()=>({Expense:{find:()=>({select:()=>({limit:()=>({lean:()=>[]})})})}}))
jest.mock('../models/category',()=>({Category:{find:()=>({distinct:()=>['餐饮'],select:()=>({lean:()=>[{name:'餐饮'}]})})}}))
jest.mock('../services/voice/resolveTags',()=>({getAvailableTagsForPrompt:()=>[{id:'t1',name:'出差'}],resolveExpenseTagIds:()=>[]}))
jest.mock('../services/deepseek/asr',()=>({transcribeAudio:()=> '午餐28元'}))
const model=jest.mocked(deepseekChat)
const respond=(data:unknown)=>model.mockResolvedValueOnce({choices:[{message:{content:JSON.stringify(data)}}]})
const request=(body:object,file?:object)=>assistant({
  user:{_id:'test',roomNumber:'home'},file,body:{categories:['餐饮'],...body}
} as any,{json:(v:unknown)=>v} as any) as Promise<any>
beforeEach(()=>{model.mockReset()})

test('追问只调用一次，保留筛选和指标，查账不提供偏好',async()=>{
  const plan={start:'2026-11-01',end:'2026-11-30',metric:'average',group:'category',where:{category:'餐饮'}}
  respond({action:'query',version:2,mode:'refine',changes:[{op:'period',value:['2026-10-01','2026-10-31']}]})
  const result=await request({text:'那2026年10月呢？',previous:{plan},preference:'私人偏好'})
  expect(result.plan).toEqual({...plan,start:'2026-10-01',end:'2026-10-31'})
  expect(model).toHaveBeenCalledTimes(1)
  expect(JSON.stringify(model.mock.calls)).not.toContain('私人偏好')
})
test('只允许一次只读澄清',async()=>{
  respond({action:'ask',message:'哪一天？'})
  const first=await request({text:'查账'})
  expect(first.pending).toBeTruthy()
  respond({action:'add',items:[]})
  const second=await request({text:'午餐28元',pending:first.pending})
  expect(second.action).toBe('ask')
  expect(second.pending).toBeUndefined()
  expect(model).toHaveBeenCalledTimes(2)
})
test('非法计划不重试，暂缓和超时转写不规划',async()=>{
  respond({action:'query',plan:{}})
  expect((await request({text:'查账'})).action).toBe('ask')
  expect((await request({text:'先别查'})).pending).toBeUndefined()
  expect(await request({context:JSON.stringify({categories:['餐饮'],transcribeOnly:true})},{})).toEqual({text:'午餐28元'})
  expect(model).toHaveBeenCalledTimes(1)
})

test('日常两笔记账只解析一次，保留原有分类和金额校验',async()=>{
  const items=['早餐','午餐'].map((description,i)=>({description,date:'2026-11-01',category:'餐饮',amount:10+i}))
  respond({action:'add',items})
  const result=await request({text:'早餐10元，午餐11元'})
  expect(result.items).toMatchObject(items)
  expect(model).toHaveBeenCalledTimes(1)
})
test('切换到独立问题时不继承旧的金额条件',async()=>{
  const plan={start:'2026-11-01',end:'2026-11-30',metric:'total',group:'category'}
  const previous={plan:{...plan,where:{amount:{op:'gt',value:100}}}}
  respond({action:'query',version:2,mode:'new',plan})
  expect((await request({text:'2026年11月一共花了多少？',previous})).plan).toEqual(plan)
  expect(model).toHaveBeenCalledTimes(1)
})

test('清除金额时保留其他条件且不拆开跨维度并集',async()=>{
  const remove=(where:object)=>analyzeLedger({
    user:{_id:'test',roomNumber:'home'},body:{
      plan:{start:'2026-11-01',end:'2026-11-30',metric:'count',group:'category',where},
      patch:{kind:'remove',value:'amount'}
    }
  } as any,{json:(v:unknown)=>v,status:(code:number)=>({json:()=>code})} as any) as Promise<any>
  const terms=[{category:'餐饮'},{amount:{op:'gt',value:50}}]
  expect((await remove({all:terms})).plan).toMatchObject({where:terms[0],metric:'count'})
  expect(await remove({any:terms})).toBe(422)
  expect(model).not.toHaveBeenCalled()
})

test('澄清使用原查询快照，补充后不携带草稿或额外历史',async()=>{
  const plan={start:'2026-11-01',end:'2026-11-30',metric:'average',group:'category',where:{category:'餐饮'}}
  respond({action:'ask',message:'想看哪个月份？'})
  const first=await request({text:'换一个月查账',previous:{plan}})
  respond({action:'query',version:2,mode:'refine',changes:[{op:'period',value:['2026-10-01','2026-10-31']}]})
  const result=await request({text:'2026年10月',pending:first.pending,previous:{plan:{...plan,metric:'total'}}})
  expect(result.plan).toEqual({...plan,start:'2026-10-01',end:'2026-10-31'})
  expect(result.pending).toBeUndefined()
  const messages=model.mock.calls[1][0].messages as {content:string}[]
  const data=JSON.parse(messages[1].content)
  expect(data.clarification).toEqual({text:'换一个月查账',question:'想看哪个月份？'})
  expect(data.previous).toEqual(plan)
  expect(data).not.toHaveProperty('turns')
  expect(model).toHaveBeenCalledTimes(2)
})

test('上月餐饮切换到笔均只请求一次，保留时间和分类',async()=>{
  const plan={start:'2026-11-01',end:'2026-11-30',metric:'total',group:'category',where:{category:'餐饮'}}
  respond({action:'query',version:2,mode:'refine',changes:[{op:'metric',value:'average'}]})
  const result=await request({text:'平均每笔多少钱？',previous:{plan}})
  expect(model).toHaveBeenCalledTimes(1)
  expect(result.plan).toEqual({...plan,metric:'average'})
  const entries=[1500,6000,3900,3600,1800].map((cents,i)=>({
    id:String(i),cents,category:i===3?'交通':'餐饮',date:i===4?'2026-12-01':'2026-11-01',
    memo:'',extra:false,tags:[]
  }))
  expect(execute(result.plan,entries)).toMatchObject({count:3,total:11400,mean:3800})
})

test.each(['今年收入是多少','本月结余','账户余额','剩余预算还有多少','这个月还能花多少钱'])('非支出问题不调用模型 %s',async text=>{
  expect(await request({text})).toMatchObject({action:'ask',message:expect.stringContaining('支出')})
  expect(model).not.toHaveBeenCalled()
})

test('标签入口按家庭内 ID 恢复筛选，拒绝不存在和名称冲突的标签',async()=>{
  const previous={start:'2026-11-01',end:'2026-11-30',group:'category',category:'',keyword:'',tagId:'t1',tag:'出差'}
  for (const patch of [{tagId:'foreign'},{tag:'其他'}]) {
    expect((await request({text:'一共几笔',previous:{...previous,...patch}})).action).toBe('ask')
  }
  expect(model).not.toHaveBeenCalled()
  respond({action:'query',version:2,mode:'refine',changes:[{op:'metric',value:'count'}]})
  const result=await request({text:'一共几笔',previous,readOnly:true})
  expect(result.plan).toMatchObject({metric:'count',where:{tag:'出差'}})
  expect(model).toHaveBeenCalledTimes(1)
  expect(JSON.stringify(model.mock.calls)).not.toContain('t1')
})
