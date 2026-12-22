import { compile,history,validate,Plan } from './plan'
import { baseline,execute,Entry } from './engine'
import { reference,resolveReference } from './details'
import { planInput } from './planner'
import { deepseekChat } from '../deepseek/client'

jest.mock('../deepseek/client')
const model=jest.mocked(deepseekChat)
const names={categories:['餐饮','交通'],tags:['出差','旅行']}
const today='2026-12-22'
const year:Plan={start:'2026-01-01',end:today,metric:'total',group:'category'}
const previous:Plan={...year,metric:'entries',order:'desc',limit:3,where:{all:[{category:'餐饮'},{amount:{op:'gt',value:100}}]}}
const fresh=(plan:unknown)=>({action:'query',version:2,mode:'new',plan})
const refine=(p:Plan,text:string,op:string,value?:unknown)=>compile({
  action:'query',version:2,mode:'refine',changes:[value===undefined?{op}:{op,value}]
},p,names,text,today)
const item:Entry={id:'1',category:'餐饮',date:today,cents:30000,extra:false,memo:'',tags:['出差','旅行']}
const data=[item,{...item,id:'2',category:'交通',cents:20100,tags:['旅行']},
  {...item,id:'3',cents:20000,extra:true,date:'2026-12-21',tags:[]}]
test('连续扩类、改阈值、改顺序，独立问题清空历史',()=>{
  const both=refine(previous,'再加交通','includeCategory','交通')
  const raised=refine(both,'提高门槛','threshold',200)
  const asc=refine(raised,'升序','order','asc')
  expect(execute(asc,data).ids).toEqual(['2','1'])
  const reset=compile(fresh({...year,start:'2026-12-21',end:'2026-12-21'}),asc,names,'另外，昨天花了多少',today)
  expect(execute(reset,data).ids).toEqual(['3'])
  expect(execute(previous,data).ids).toEqual(['1','3'])
  expect(execute(refine(both,'移除交通','removeCategory','交通'),data).ids).toEqual(['1','3'])
  expect(execute(refine(previous,'改成交通','category','交通'),data).ids).toEqual(['2'])
})
test('T12 T13 改趋势移除排名，取消比较清理增长排序',()=>{
  const trend=refine(previous,'看趋势','result',{group:'month',metric:'total'})
  const regular=refine(trend,'只看日常','extra',false)
  expect(regular.limit).toBeUndefined()
  expect(execute(regular,data).rows[0]).toMatchObject({label:'2026-12',value:30000})
  const plain=refine({...year,compare:'year',sort:'growth'},'取消对比','clearCompare')
  expect(plain).toEqual(year)
  expect(execute(refine(plain,'改看笔数','result',{metric:'count',group:'category'}),data).count).toBe(3)
})
test('T09 T10 双标签、否定和不同占比分母',()=>{
  const tags=[{tag:'出差'},{tag:'旅行'}]
  expect(execute({...year,where:{any:tags}},data).count).toBe(2)
  expect(execute({...year,where:{all:tags}},data).count).toBe(1)
  expect(execute({...year,where:{not:tags[0]}},data).count).toBe(2)
  const where={all:[{extra:false},{category:'餐饮'}]}
  expect(execute({...year,where,share:'scope'},data).denominator).toBe(50100)
  expect(execute({...year,where,share:'all'},data).denominator).toBe(70100)
})
test('T07 T11 T24 按日合计区别于单笔，基期对齐，空值不产生虚假均值',()=>{
  expect(execute({...year,group:'day',limit:1},data).rows[0].value).toBe(50100)
  expect(execute({...year,metric:'entries',limit:1},data).rows[0].value).toBe(30000)
  expect(baseline({...year,start:'2026-12-01',compare:'previous'})).toEqual(['2026-11-01','2026-11-22'])
  expect(baseline({...year,compare:'year'})).toEqual(['2025-01-01','2025-12-22'])
  expect(execute({...year,compare:'year'},data).rows[0].rate).toBeNull()
  expect(execute({...year,metric:'average'},[]).mean).toBeNull()
  expect(execute({...year,where:{category:'餐饮'},share:'all'},[]).denominator).toBe(0)
})
test.each([{group:'other'},{where:{tag:'外部'}},{where:{amount:{op:'bad',value:100}}},
  {where:{amount:{op:'gt',value:-1}}},{limit:0},{start:'2020-01-01'},{userId:'1'},{where:{tagId:'1'}},{where:{category:'外部'}},{where:{amount:{op:'gt',value:1.234}}},
  {limit:101},{where:{all:[]}},{partition:'month'},{metric:'entries',having:{op:'gt',value:1}},{start:'2026-02-29'}])(
  'T18 拒绝非法计划 %p',patch=>expect(()=>validate({...year,...patch},names)).toThrow())
test.each(['今年100到500元','今年单笔超过500','今年餐饮','今年每月最高三笔','最近0天','今年最高和最低各三笔','今年日常开销'])(
  '条件丢失 %s',text=>expect(()=>compile(fresh({...year}),undefined,names,text,today)).toThrow())
test('T19 T23 只读拒绝新增、篡改、无前置追问、模型截断和故障',async()=>{
  const parse=()=>planInput({text:'查账',today,names,previous,readOnly:true})
  model.mockResolvedValueOnce({choices:[{message:{content:'{"action":"add"}'}}]})
  expect((await parse()).action).toBe('ask')
  expect(()=>history({plan:{...year,where:{tagId:'other'}}},names)).toThrow()
  expect(()=>compile({action:'query',version:2,mode:'refine',changes:[{op:'order',value:'asc'}]},undefined,names,'升序',today)).toThrow()
  model.mockResolvedValueOnce({choices:[{finish_reason:'length',message:{content:'{}'}}]})
  expect((await parse()).action).toBe('ask')
  model.mockResolvedValueOnce({choices:[{message:{content:'{'}}]})
  expect((await parse()).action).toBe('ask')
  model.mockRejectedValueOnce(Error('timeout'))
  await expect(parse()).rejects.toThrow()
})
test('短期引用按家庭隔离，过期不能回退全量',()=>{
  jest.useFakeTimers()
  const ids=Array(40).fill('test')
  const [token]=reference('a',ids)
  expect(resolveReference('b',token)).toBeUndefined()
  expect(resolveReference('a',token)).toEqual(ids)
  jest.advanceTimersByTime(901000)
  expect(resolveReference('a',token)).toBeUndefined()
  jest.useRealTimers()
})

test('分类增删按同一轮集合更新，未限定分类时移除表示排除',()=>{
  const request={action:'query',version:2,mode:'refine',changes:[
    {op:'removeCategory',value:'餐饮'},{op:'includeCategory',value:'交通'}
  ]}
  const p=compile(request,previous,names,'餐饮换交通',today)
  expect(execute(p,data).ids).toEqual(['2'])
  const excluded=refine({...year,where:{tag:'旅行'}},'排除交通','removeCategory','交通')
  expect(execute(excluded,data).ids).toEqual(['1'])
  expect(()=>refine(previous,'去掉餐饮','removeCategory','餐饮')).toThrow()
  expect(execute(previous,data).ids).toEqual(['1','3'])
})
test('受控的日期等价表达与比较基期必须可验证',()=>{
  const month={...year,start:'2026-12-01'}
  const compare={previous:{start:'2026-11-01',end:'2026-11-22'}}
  expect(compile(fresh({...month,compare}),undefined,names,'环比',today).compare).toBe('previous')
  compare.previous.end='2026-11-30'
  expect(()=>compile(fresh({...month,compare}),undefined,names,'环比',today)).toThrow()
  const filtered=compile(fresh({...year,where:{not:{dates:['2026-12-01','2026-12-31']}}}),undefined,names,'排除本月',today)
  expect(filtered.where).toEqual({not:{dates:['2026-12-01',today]}})
  expect(()=>compile(fresh({...year,where:{dates:['2025-01-01','2025-02-01']}}),undefined,names,'年内',today)).toThrow()
})
test('改开闭边界时需要实际改变候选集，不能只核对前两名',()=>{
  const top={...previous,limit:1,where:{amount:{op:'gt' as const,value:200}}}
  const changed=refine(top,'包含边界','amount',{op:'gte',value:200})
  expect(execute(changed,data).ids).toEqual(execute(top,data).ids)
  const all=refine(changed,'改查笔数','result',{metric:'count',group:'category'})
  expect(execute(all,data).ids).toEqual(['1','2','3'])
})
test('清除独立的排除条件，禁止从跨维度并集选择性拆除',()=>{
  const filtered=refine(year,'排除餐饮','removeCategory','餐饮')
  expect(refine(filtered,'不限分类','category','clear')).toEqual(year)
  const mixed={...year,where:{any:[{category:'交通'},{memo:'面馆'}]}}
  expect(()=>refine(mixed,'不限分类','category','clear')).toThrow()
})

test('同维度多标签从交集切换并集，切换占比保留选择',()=>{
  const both=refine(year,'出差和旅行','tag',{all:['旅行','出差']})
  expect(execute(both,data).count).toBe(1)
  const any=refine(both,'任一标签','tag',{any:['旅行','出差']})
  expect(execute(any,data).count).toBe(2)
  const share=refine(any,'这些占全部多少','share','all')
  expect(execute(share,data)).toMatchObject({denominator:70100,total:50100})
  expect(refine(share,'取消占比','share','clear')).toEqual(any)
  expect(()=>refine(any,'加外部','tag',{all:['旅行','外部']})).toThrow()
})
test('追加日常条件不能清空未提及的标签',()=>{
  const p={...year,where:{tag:'旅行'}}
  const request={version:2,action:'query',mode:'refine',changes:[{op:'extra',value:false},{op:'tag',value:'clear'}]}
  expect(()=>compile(request,p,names,'只保留日常的部分',today)).toThrow()
  expect(compile(request,p,names,'忽略标签，改看日常',today).where).toEqual({extra:false})
  expect(refine({...previous,metric:'total',share:'all'},'不看比例','clear','share').share).toBeUndefined()
  expect(()=>refine(year,'清空','clear','userId')).toThrow()
})
test('切换统计可重复声明清除旧排名，不能同时给冲突上限',()=>{
  const raw={action:'query',version:2,mode:'refine',changes:[
    {op:'clear',value:'limit'},{op:'clear',value:'order'},
    {op:'result',value:{group:'month',metric:'total'}}
  ]}
  expect(compile(raw,previous,names,'改按月统计',today)).toEqual({...year,group:'month',where:previous.where})
  Object.assign(raw.changes[2].value,{limit:2})
  expect(()=>compile(raw,previous,names,'改按月统计',today)).toThrow()
})
test('不同协议中的标签集合、金额比较必须等价且受同样校验',()=>{
  const plan=compile(fresh({...year,where:{all:[{tag:{all:['旅行','出差']}},{amount:{gte:300}}]}}),
    undefined,names,'旅行和出差',today)
  expect(execute(plan,data).ids).toEqual(['1'])
  for(const where of [{tag:{all:['未知']}},{tag:{any:[]}},{amount:{gt:-1}},{amount:{eq:'20'}}]) {
    expect(()=>compile(fresh({...year,where}),undefined,names,'未知',today)).toThrow()
  }
})
test('闭区间与其他筛选叠加后可独立取消上界',()=>{
  const interval=compile(fresh({...year,where:{all:[{category:'餐饮'},{between:[100,250]}]}}),
    undefined,names,'餐饮',today)
  expect(execute(interval,data).ids).toEqual(['3'])
  const result=refine(interval,'去除上界','amount',{op:'gte',value:100})
  expect(execute(result,data).ids).toEqual(['1','3'])
})
test('增量里的上下界可交换顺序，重复、冲突和无交集均不能执行',()=>{
  const range=(...bounds:unknown[])=>compile({action:'query',version:2,mode:'refine',
    changes:bounds.map(value=>({op:'amount',value}))},previous,names,'调整范围',today)
  const low={op:'gte',value:200},high={op:'lt',value:300}
  expect(range(low,high)).toEqual(range(high,low))
  expect(execute(range(low,high),data).ids).toEqual(['3'])
  expect(()=>range(low,low)).toThrow()
  expect(()=>range(low,{op:'lt',value:200})).toThrow()
  expect(()=>range(high,{op:'gte',value:301})).toThrow()
  expect(()=>range(low,high,{op:'lte',value:500})).toThrow()
  expect(()=>range(low,{...high,invalid:true})).toThrow()
})
test('两个方向的排名清除指令等价，完整输出中不能又设置同一上限',()=>{
  const changes=[{op:'result',value:{metric:'count',group:'month'}},{op:'limit',value:'clear'}]
  const raw={action:'query',version:2,mode:'refine',changes}
  expect(compile(raw,previous,names,'只按月数',today)).toEqual({...year,metric:'count',group:'month',where:previous.where})
  Object.assign(changes[0].value,{limit:2})
  expect(()=>compile(raw,previous,names,'只按月数',today)).toThrow()
})

test.each([
  ['今年超过5,000元','gt',5000], ['不超过5000块钱','lte',5000],
  ['至少0.5万','gte',5000], ['今年5000元以上','gte',5000],
  ['今年低于5000.01的消费','lt',5000.01], ['等于0元','eq',0],
  ['今年支出 >= ￥5000','gte',5000], ['今年超过五千元','gt',5000]
] as const)('金额比较必须与原文一致 %s',(text,op,value)=>{
  const plan={...year,where:{amount:{op,value}}}
  expect(compile(fresh(plan),undefined,names,text,today)).toEqual(plan)
  expect(()=>compile(fresh(year),undefined,names,text,today)).toThrow()
  const wrong={op:op==='gt'?'gte':'gt',value}
  expect(()=>compile(fresh({...year,where:{amount:wrong}}),undefined,names,text,today)).toThrow()
})

test('快捷查询的筛选可以延续，切换分组不丢失单笔金额',()=>{
  const p=history({...year,category:'餐饮',regular:true,amountOperator:'gt',amountValue:200},names)!
  const daily=refine(p,'按天看趋势','group','day')
  expect(daily.where).toEqual(p.where)
  expect(execute(daily,data).ids).toEqual(['1'])
})

test('本年度最高五笔按单笔金额排序并排除去年支出',()=>{
  const plan=compile(fresh({...year,metric:'entries',limit:5,order:'desc'}),undefined,names,'本年度支出最高的五笔是什么',today)
  const rows=[50,20,80,40,10,70].map((cents,i)=>({...item,cents,id:String(i)}))
  const lastYear={...item,date:'2025-12-31',id:'old'}
  expect(execute(plan,[...rows,lastYear]).ids).toEqual(['2','5','0','3','1'])
})

test('备注引号内的分类与金额按字面匹配，不改变原筛选',()=>{
  const memo='交通超过500元'
  const next=refine(previous,'只看备注“交通超过500元”','memo',memo)
  expect(execute(next,[{...item,memo},{...item,id:'2',memo,category:'交通'},item]).ids).toEqual(['1'])
  expect(()=>refine(previous,'只看备注“交通超过500元”','memo','交通')).toThrow()
})

test('离散金额不包含中间值，金额区间并集各自保留边界',()=>{
  const exact=(value:number)=>({amount:{op:'eq',value}})
  const separate=compile(fresh({...year,where:{any:[exact(200),exact(300)]}}),undefined,names,'200元或300元',today)
  expect(execute(separate,data).ids).toEqual(['1','3'])
  const query=(upper:number)=>compile(fresh({...year,where:{any:[{between:[1000,2000]},{between:[3000,upper]}]}}),
    undefined,names,'1,000到2,000元或3,000到4,000元',today)
  expect(()=>query(3999)).toThrow('请完整保留金额闭区间')
  const ranges=query(4000)
  const rows=[999,1000,2000,2500,3000,4000,4001].map(n=>({...item,id:String(n),cents:n*100}))
  expect(execute(ranges,rows).ids).toEqual(['1000','2000','3000','4000'])
})

test('明确金额区间要同时满足两个端点，不能漏条件、反向或改成并集',()=>{
  const low={amount:{op:'gt',value:20}}, high={amount:{op:'lt',value:100}}
  const run=(where:unknown,text='本月单笔超过20元且低于100元的支出')=>
    compile(fresh({...year,start:'2026-12-01',where}),undefined,names,text,today)
  for(const where of [low,high,{any:[low,high]},{not:{all:[low,high]}},{all:[low,{amount:{op:'lte',value:100}}]}])
    expect(()=>run(where)).toThrow()
  expect(()=>run({all:[low,high,{amount:{op:'gt',value:50}}]})).toThrow()
  expect(run({all:[low,high]}).where).toEqual({all:[low,high]})
  const terms=[{amount:{op:'gte',value:100}},{amount:{op:'lte',value:200}}]
  expect(()=>run({any:terms},'本月100到200元的支出')).toThrow()
  expect(run({all:terms},'本月100到200元的支出').where).toEqual({all:terms})
})

test('明确日期覆盖错误账期，年度排行拒绝错误笔数或方向',()=>{
  const rank={...year,start:'2026-12-01',metric:'entries',limit:5,order:'desc'}
  const run=(patch:object)=>compile(fresh({...rank,...patch}),undefined,names,'本年度支出最高的五笔是什么',today)
  expect(run({})).toMatchObject({...rank,start:year.start})
  for(const patch of [{limit:10},{order:'asc'},{metric:'total'},{both:true,order:undefined}])
    expect(()=>run(patch)).toThrow()
  expect(compile(fresh({...rank,order:'asc'}),undefined,names,'今年最低五笔',today).order).toBe('asc')
  expect(compile(fresh({...rank,order:'asc'}),undefined,names,'今年从低到高前五笔',today).start).toBe(year.start)
  expect(compile(fresh(year),undefined,names,'今天花了多少钱',today)).toMatchObject({start:today,end:today})
})

test('周一恰逢月初时环比仍为前七天，明确月度时按上月进度',()=>{
  const week:Plan={...year,start:'2026-06-01',end:'2026-06-07',compare:'previous'}
  expect(baseline(week)).toEqual(['2026-05-25','2026-05-31'])
  expect(baseline(compile(fresh(week),undefined,names,'本月支出环比',week.end))).toEqual(['2026-05-01','2026-05-07'])
})

test('日期校正不扩大子区间，本周环比按上周相同进度比较',()=>{
  const run=(text:string,start:string,end:string,compare?:'previous')=>
    compile(fresh({...year,start,end,...(compare?{compare}:{})}),undefined,names,text,'2026-06-03')
  expect(run('本周一花了多少','2026-06-01','2026-06-01').end).toBe('2026-06-01')
  expect(run('今年前三个月支出','2026-01-01','2026-03-31').end).toBe('2026-03-31')
  expect(baseline(run('本周支出环比','2026-06-01','2026-06-03','previous'))).toEqual(['2026-05-25','2026-05-27'])
})

test('清除占比所需的分类后恢复普通汇总',()=>{
  for(const share of ['all','scope'] as const) {
    const plan=refine({...year,share,where:{category:'餐饮'}},'清除分类','category','clear')
    expect(plan).toEqual(year)
  }
})

test('金额连接词与同一问题中的分类连接词互不干扰',()=>{
  const low={amount:{op:'gt',value:20}},high={amount:{op:'lt',value:100}}
  const run=(where:unknown,text:string)=>compile(fresh({...year,where}),undefined,names,text,today)
  const cats={any:[{category:'餐饮'},{category:'交通'}]}
  expect(run({all:[cats,low,high]},'餐饮或交通中超过20且低于100的支出').where).toBeDefined()
  const options={any:[{amount:{op:'lt',value:20}},{amount:{op:'gt',value:100}}]}
  expect(run({all:[{category:'餐饮'},options]},'餐饮中低于20或超过100的支出').where).toBeDefined()
  expect(()=>run({all:[{category:'餐饮'},...options.any]},'餐饮中低于20或超过100的支出')).toThrow()
})
