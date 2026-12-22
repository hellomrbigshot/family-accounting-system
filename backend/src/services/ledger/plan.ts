import dayjs from 'dayjs'
import { baseline } from './calendar'
import { period, validPeriod } from '../../utils/queryDates'
import { explicitAmounts } from '../../utils/queryAmount'
import { normalizeQuestion } from '../../utils/queryLanguage'

export type Names = { categories:string[], tags:string[] }
export type Condition = { all:Condition[] } | { any:Condition[] } | { not:Condition } |
  { category:string } | { tag:string } | { memo:string } | { extra:boolean } |
  { amount:Bound } | { weekdays:number[] } | { dates:[string,string] }
export type Bound = { op:'gt'|'lt'|'gte'|'lte'|'eq', value:number }
export type Group = 'category'|'month'|'day'|'week'|'quarter'|'year'
export type Plan = {
  start:string, end:string, group:Group, metric:'total'|'count'|'entries'|'average'|'monthlyAverage'|'dailyAverage',
  where?:Condition, having?:Bound, partition?:Group, limit?:number, order?:'asc'|'desc', both?:boolean,
  share?:'all'|'scope', compare?:'year'|'previous'|[string,string], sort?:'growth'|'rate'
}
export function check(ok:unknown, reason='条件不完整或相互冲突，请明确查询范围和统计方式。'):asserts ok {
  if (!ok) throw new Error(reason)
}
function keys(o:any, allowed:string) {
  check(o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).every(k=>allowed.split(' ').includes(k)))
  return Object.keys(o)
}
function bound(b:any) {
  check(keys(b,'op value').length===2 && ['gt','lt','gte','lte','eq'].includes(b.op) &&
    typeof b.value==='number' && b.value>=0 && b.value<=1e9 && Number(b.value.toFixed(2))===b.value)
}
function dates(d:any) {
  check(Array.isArray(d) && d.length===2 && validPeriod(d[0],d[1]))
}
const groups=['category','month','day','week','quarter','year']
const fields='start end group metric where having partition limit order both share compare sort'
export function validate(p:any,names:Names):Plan {
  keys(p,fields)
  check(validPeriod(p.start,p.end) && groups.includes(p.group) &&
    ['total','count','entries','average','monthlyAverage','dailyAverage'].includes(p.metric))
  let nodes=0
  function visit(c:any,depth=0) {
    check(++nodes<=32 && depth<=5 && keys(c,'all any not category tag memo extra amount weekdays dates').length===1)
    if ('all' in c || 'any' in c) {
      const list='all' in c?c.all:c.any
      check(Array.isArray(list) && list.length)
      list.forEach(v=>visit(v,depth+1))
    } else if ('not' in c) visit(c.not,depth+1)
    else if ('category' in c) check(names.categories.includes(c.category))
    else if ('tag' in c) check(names.tags.includes(c.tag))
    else if ('memo' in c) check(typeof c.memo==='string' && c.memo.trim() && c.memo.length<=80)
    else if ('extra' in c) check(typeof c.extra==='boolean')
    else if ('amount' in c) bound(c.amount)
    else if ('dates' in c) {
      dates(c.dates)
      check(c.dates[0]>=p.start && c.dates[1]<=p.end)
    } else check(Array.isArray(c.weekdays) && c.weekdays.length && c.weekdays.length<=7 &&
      c.weekdays.every((n:number)=>Number.isInteger(n)&&n>=1&&n<=7))
  }
  if ('where' in p) visit(p.where)
  if ('limit' in p) check(Number.isInteger(p.limit)&&p.limit>=1&&p.limit<=100)
  if ('order' in p) check(['asc','desc'].includes(p.order))
  if ('partition' in p) check(groups.includes(p.partition)&&p.metric==='entries'&&p.limit)
  if ('both' in p) check(p.both===true && p.metric==='entries' && p.limit && !p.partition && !p.order)
  if ('having' in p) {
    check(p.metric==='total'&&!p.compare&&!p.share)
    bound(p.having)
  }
  if ('compare' in p) {
    if (!['year','previous'].includes(p.compare)) dates(p.compare)
    check(p.group==='category'&&!p.share&&['count','total'].includes(p.metric))
  }
  if(p.compare && p.where) check(!leaves(p.where).some(c=>'dates' in c))
  if ('sort' in p) check(p.compare&&['rate','growth'].includes(p.sort))
  if(p.share==='scope') check(leaves(p.where).some(c=>'category' in c))
  if ('share' in p) check(['all','scope'].includes(p.share)&&['count','total'].includes(p.metric)&&p.where)
  if (['monthlyAverage','dailyAverage'].includes(p.metric)) check(!p.limit&&!p.order)
  return p
}

// 只修改顶层交集中的独立维度。混合或否定分支不能安全拆分时要求重新描述。
export function replace(p:Plan,key:string,next?:Condition) {
  // 展平同层交集，保留并集和否定边界，区间条件才可作为同一维度更新。
  const conjuncts=(term:Condition):Condition[]=>'all' in term?term.all.flatMap(conjuncts):[term]
  const terms=p.where?conjuncts(p.where):[]
  const old=terms.filter(t=>leaves(t).some(leaf=>key in leaf))
  const keep=terms.filter(t=>!old.includes(t))
  const options=old.flatMap(t=>'any' in t?t.any:[t])
  // 清除维度也应移除同维度的排除项，不能拆开跨维度或条件。
  const pure=(term:Condition):boolean=>key in term ||
    ('not' in term && pure(term.not)) ||
    ('any' in term && term.any.every(pure)) ||
    ('all' in term && term.all.every(pure))
  check(next ? options.every(t=>key in t) : old.every(pure))
  if (next && 'all' in next) keep.push(...next.all)
  else if (next) keep.push(next)
  if (keep.length) p.where=keep.length===1?keep[0]:{all:keep}
  else delete p.where
  if(!next && (!p.where || (key==='category' && p.share==='scope'))) delete p.share
}
export function history(previous:any,names:Names,tags:{id:string,name:string}[]=[]):Plan|undefined {
  if (!previous) return
  if (previous.plan) return validate(previous.plan,names)
  const q=previous
  check(Object.keys(q).every(k=>'start end group metric category keyword tag tagId regular extraOnly limit order sort amountOperator amountValue compareStart compareEnd share'.split(' ').includes(k)))
  const p:Plan={start:q.start,end:q.end,group:q.group,metric:q.metric||'total'}
  if(q.compareStart||q.compareEnd) p.compare=[q.compareStart,q.compareEnd]
  if(q.sort==='growth'||q.sort==='rate') p.sort=q.sort
  if(q.share) p.share='all'
  if (q.limit) p.limit=q.limit
  if (q.order) p.order=q.order
  if (q.category) replace(p,'category',{category:q.category})
  if (q.tagId!=null || q.tag!=null) {
    const tag=tags.find(t=>t.id===q.tagId)
    check(tag && (!q.tag || q.tag===tag.name),'标签已失效')
    replace(p,'tag',{tag:tag.name})
  }
  if (q.keyword) replace(p,'memo',{memo:q.keyword})
  if (q.regular||q.extraOnly) replace(p,'extra',{extra:!!q.extraOnly})
  if (q.amountOperator || q.amountValue!==undefined) replace(p,'amount',{amount:{op:q.amountOperator,value:q.amountValue}})
  return validate(p,names)
}
function expand(c:any,depth=0):Condition {
  check(depth<=5)
  if(keys(c,'all any not category tag memo extra amount weekdays dates between').length===1) {
    if('tag' in c && c.tag && typeof c.tag==='object') {
      const [join]=keys(c.tag,'all any')
      check(Object.keys(c.tag).length===1 && Array.isArray(c.tag[join]))
      const items=c.tag[join].map((tag:unknown)=>{
        check(typeof tag==='string')
        return {tag}
      })
      return join==='all'?{all:items}:{any:items}
    }
    if('amount' in c && c.amount && typeof c.amount==='object' && Object.keys(c.amount).length===1) {
      const [op]=Object.keys(c.amount)
      if(['gt','gte','lt','lte','eq'].includes(op)) {
        const amount={op,value:c.amount[op]}
        bound(amount)
        return {amount} as Condition
      }
    }
    if('amount' in c && c.amount && typeof c.amount==='object' && 'between' in c.amount) {
      check(Object.keys(c.amount).length===1)
      return expand(c.amount,depth)
    }
    if('between' in c) {
      check(Array.isArray(c.between)&&c.between.length===2&&c.between[0]<=c.between[1])
      return {all:[{amount:{op:'gte',value:c.between[0]}},{amount:{op:'lte',value:c.between[1]}}]}
    }
    for(const k of ['all','any']) if(k in c) c[k]=c[k].map((v:unknown)=>expand(v,depth+1))
    if('not' in c) c.not=expand(c.not,depth+1)
  }
  return c
}
// 以下转换只接受与规范形式等价的表达。运算边界仍由同一个校验器检查。
function normalizePeriods(p:Plan) {
  if (p.compare && typeof p.compare==='object' && !Array.isArray(p.compare)) {
    const candidate=p.compare as Record<string,unknown>
    const [kind]=keys(candidate,'year previous')
    check(Object.keys(candidate).length===1)
    const span=candidate[kind] as {start:string,end:string}
    check(keys(span,'start end').length===2)
    const relative=kind as 'year'|'previous'
    const expected=baseline({...p,compare:relative})
    check(expected && expected[0]===span.start && expected[1]===span.end,'比较基期与实际周期不一致')
    p.compare=relative
  }
  // 子区间永远与主时间范围取交集。完整自然月可跨越本期截止日。
  for(const leaf of leaves(p.where)) {
    if(!('dates' in leaf)) continue
    dates(leaf.dates)
    const [a,b]=leaf.dates
    check(a<=p.end && b>=p.start,'子区间不在查询周期内')
    leaf.dates=[a<p.start?p.start:a,b>p.end?p.end:b]
  }
}

function editCategories(p:Plan,changes:{op:string,value:unknown}[],names:Names,text:string) {
  const additions:string[]=[],removals:string[]=[]
  for(const {op,value} of changes) {
    const values=Array.isArray(value)?value:[value]
    check(values.length && values.length<=12)
    for(const name of values) {
      check(names.categories.includes(name) && text.includes(name))
      check(!additions.includes(name)&&!removals.includes(name))
      if(op==='includeCategory') additions.push(name)
      else removals.push(name)
    }
  }
  const current=leaves(p.where).flatMap(c=>'category' in c?[c.category]:[])
  if(!current.length && !additions.length) {
    const excluded=removals.map(category=>({category}))
    replace(p,'category',{not:excluded.length===1?excluded[0]:{any:excluded}})
    return
  }
  // 原先没有分类筛选，首次选中一组分类等价于设置该集合。
  check(removals.every(name=>current.includes(name)))
  const next=[...new Set([...current.filter(name=>!removals.includes(name)),...additions])]
  check(next.length,'移除全部已选分类后范围不明确，请明确是否取消分类条件')
  replace(p,'category',next.length===1?{category:next[0]}:{any:next.map(category=>({category}))})
}

function leaves(c?:Condition):Condition[] {
  if(!c) return []
  if('all' in c) return c.all.flatMap(leaves)
  if('any' in c) return c.any.flatMap(leaves)
  if('not' in c) return leaves(c.not)
  return [c]
}
// 复合追问可能增补一个维度、同时误删另一个。清除历史限制需要独立来源。
const removalSources:Record<string,string[]>={
  category:['分类','类别','品类'],tag:['标签','标记'],memo:['备注','关键词'],
  amount:['金额','数额','门槛','价钱','单价'],extra:['日常','额外','支出类型'],
  share:['比例','占比','比重','几成','百分比']
}
function checkRemoval(key:string,previous:Plan,text:string) {
  const sources=removalSources[key] || []
  const old=leaves(previous.where).filter(condition=>key in condition)
  if(!old.length && !(key==='share'&&previous.share)) return
  const named=old.flatMap(condition=>Object.values(condition).filter(value=>typeof value==='string'))
  check([...sources,...named].some(word=>text.includes(word)),'请明确要取消的筛选条件。')
}

// 同一维度只接受互补的上下界。重复下界、冲突区间或混入清除动作均不能猜测。
function normalizeChanges(changes:any[]) {
  const bounds=changes.filter(change=>change?.op==='amount')
  if(bounds.length!==2) return changes
  for(const change of bounds) {
    check(keys(change,'op value').length===2)
    bound(change.value)
  }
  const pair=interval(bounds.map(c=>c.value))
  return changes.filter(c=>c!==bounds[1]).map(c=>c===bounds[0]?{op:'amount',value:pair}:c)
}

function interval(bounds:Bound[]):Condition {
  const lower=bounds.find(c=>c.op==='gt'||c.op==='gte')
  const upper=bounds.find(c=>c.op==='lt'||c.op==='lte')
  check(lower && upper,'同一金额方向存在多个条件，请明确唯一边界')
  check(lower.value<upper.value ||
    (lower.value===upper.value && lower.op==='gte' && upper.op==='lte'),'金额上下界不存在交集')
  return {all:[{amount:lower},{amount:upper}]}
}

export function compile(raw:any,previous:Plan|undefined,names:Names,text:string,today:string) {
  check(keys(raw,'action version mode plan changes').length===4 && raw.version===2 && raw.action==='query')
  const fresh=raw.mode==='new'
  check(fresh ? raw.plan&&!raw.changes : raw.mode==='refine'&&previous&&!raw.plan&&Array.isArray(raw.changes)&&raw.changes.length&&raw.changes.length<=8)
  const p:any=structuredClone(fresh?raw.plan:previous)
  const touched=new Set<string>()
  const categoryEdits:{op:string,value:unknown}[]=[]
  if (!fresh) for (const c of normalizeChanges(raw.changes)) {
    keys(c,'op value')
    // result 本身会清除旧排名。接受显式重复清除，但不得同时设置同一字段。
    const removed=c.op==='clear'?c.value:c.value==='clear'?c.op:undefined
    if(['limit','order','partition','both'].includes(removed)) {
      const replacement=raw.changes.find((change:{op:string})=>change.op==='result')
      check(replacement?.value && !(removed in replacement.value) &&
        !raw.changes.some((change:{op:string})=>change!==c && change.op===removed))
      continue
    }
    const clear=c.op==='clear'
    if(clear) check(typeof c.value==='string' && Object.hasOwn(removalSources,c.value))
    const op=clear?c.value:c.op
    const value=clear?'clear':c.value
    if(value==='clear' && (raw.changes.length>1 || op==='tag' || op==='memo')) {
      checkRemoval(op,previous!,text)
    }
    if(op==='includeCategory'||op==='removeCategory') {
      categoryEdits.push({op,value})
      continue
    }
    const dimension=op==='threshold'?'amount':op
    check(typeof op==='string' && !touched.has(dimension))
    touched.add(dimension)
    if (op==='clearCompare') {
      check(!('value' in c))
      delete p.compare
      delete p.sort
    } else if (op==='period') {
      dates(value)
      check(!Array.isArray(p.compare))
      p.start=value[0]
      p.end=value[1]
    } else if (op==='metric'||op==='group') {
      check(!touched.has('result') && p.metric!=='entries' && typeof value==='string' &&
        (op!=='metric'||value!=='entries'),'切换明细或排名需要完整输出设置')
      p[op]=value
    } else if (op==='result') {
      check(!touched.has('metric') && !touched.has('group'))
      keys(value,'metric group partition limit order both share having')
      check(value.metric || value.group)
      if(!('metric' in value)) check(p.metric!=='entries','请明确输出指标')
      if(!('group' in value) && value.metric==='entries') p.group='category'
      for (const k of ['partition','limit','order','both','share','having']) delete p[k]
      Object.assign(p,value)
    } else if (op==='share') {
      if(value==='clear') delete p.share
      else {
        check(value==='scope'||value==='all')
        p.share=value
      }
    } else if (op==='memo' && value && typeof value==='object') {
      check(keys(value,'any').length===1 && Array.isArray(value.any) && value.any.length)
      replace(p,'memo',{any:value.any.map((memo:unknown)=>({memo}))})
    } else if (op==='tag' && value && typeof value==='object') {
      replace(p,'tag',expand({tag:value}))
    } else if (op==='limit') {
      check(p.metric==='entries'||p.limit)
      p.limit=value
    } else if (op==='order') {
      check(value)
      p.order=value
    } else if (op==='amount' && typeof value==='object' && value && 'all' in value) {
      check(keys(value,'all').length===1 && Array.isArray(value.all) && value.all.length===2)
      for(const item of value.all) {
        check(keys(item,'amount').length===1)
        bound(item.amount)
      }
      replace(p,'amount',interval(value.all.map((item:{amount:Bound})=>item.amount)))
    } else if (op==='threshold') {
      const amounts=leaves(p.where).flatMap(t=>'amount' in t?[t.amount]:[])
      check(amounts.length===1)
      amounts[0].value=value
    } else {
      check(['category','amount','tag','memo','extra'].includes(op)&&'value' in c)
      const term=value==='clear'?undefined:op==='category'&&Array.isArray(value)
        ? {any:value.map(category=>({category}))}:expand({[op]:value})
      replace(p,op,term)
    }
  }
  if(categoryEdits.length) {
    check(!touched.has('category'))
    editCategories(p,categoryEdits,names,text)
  }
  const input=normalizeQuestion(text.replace(/[“「"](.+?)[”」"]/g,(_,word)=>{
    check(JSON.stringify(p.where||{}).includes(JSON.stringify(word)))
    return ''
  }))
  // 单笔不分组时 group 不参与运算。时间分组的单笔榜等价于按该周期分区。
  if (p.metric==='entries') {
    if (p.order==='both' && !('both' in p)) {
      p.both=true
      delete p.order
    }
    if (!('group' in p)) p.group='category'
    if (p.group!=='category') {
      check(!p.partition || p.partition===p.group)
      p.partition=p.group
      p.group='category'
    }
  }
  if(fresh && !('group' in p) && !p.limit && !p.order && !p.having && !p.partition &&
    ['total','count'].includes(p.metric)) p.group='category'
  if(fresh && p.having && Object.keys(p.having).length===1 && p.having.amount) p.having=p.having.amount
  if(fresh && p.where) p.where=expand(p.where)
  const calendar=period(input,today)
  if(calendar) check(calendar.start && calendar.end,'日期无效')
  // 仅校正单一明确账期，保留离散日期和排除窗口。
  const cycles=input.match(/(?:今年|去年|\d{4}年)?(?:\d+月(?:\d+[号日])?|[上下]半年|第[1-4]季度)|\d{4}-\d\d-\d\d|(?:上|这|本|下)个?季度|(?:最近|过去|近)(?:\d+天|\d+个?月|半年)|上周|本周|这周|昨天|昨日|今天|今日|今年|本年|去年|\d{4}年|上上月|上个?月|本月|这个月|当月/g)
  if(calendar && cycles?.length===1 && !Array.isArray(p.compare) &&
      !/(?:从(?!低|高)|以来|之前|之后|截至|周[一二三四五六日天末1-7]|(?:年|月|周)(?:度)?(?:前|后|第)\d+(?:个?月|天|周|季)|年初|年底|月初|月末|月底|上旬|中旬|下旬|(?:年|月|日|号|天)(?:到|至(?!今)|~))/.test(input) &&
      !/(?:排除|除去|不含|去掉)$/.test(input.slice(0,input.indexOf(cycles[0]))) &&
      !leaves(p.where).some(t=>'dates' in t)) {
    p.start=calendar.start
    p.end=calendar.end
  }
  // 当月完整自然月与已发生账目的交集只到今天，不放开任意未来日期。
  if(p.start===today.slice(0,8)+'01' && p.end===dayjs(today).endOf('month').format('YYYY-MM-DD') && !p.compare) {
    p.end=today
  }
  if(fresh) normalizePeriods(p)
  validate(p,names)
  check(p.end<=today,'查询截止日期不能晚于今天。')
  // 单一正日期窗口就是实际账期。保留依赖外层时间跨度的平均值、占比与比较。
  if(p.where && 'dates' in p.where && !p.compare && !p.share &&
    ['total','count','entries'].includes(p.metric)) {
    const [start,end]=p.where.dates
    p.start=start
    p.end=end
    delete p.where
  }
  const dimensions:Record<string,string>={月:'month',周:'week',星期:'week',年:'year',季度:'quarter',天:'day',日:'day',分类:'category'}
  for(const [,unit] of input.matchAll(/(?:每|逐|各)(?:个)?(季度|分类|星期|[月周年天日])/g)) {
    if(p.metric==='entries') check(p.partition===dimensions[unit],'缺少分区 '+dimensions[unit])
    if(p.metric==='total'||p.metric==='count') check(p.group===dimensions[unit],'分组应为 '+dimensions[unit])
  }
  const high=/最高|最大|最多|最贵|从高到低|降序/.test(input)
  const low=/最低|最小|最少|最便宜|从低到高|升序/.test(input)
  if(high && low) check(p.both,'两个方向的排名需要order=both')
  const rank=input.match(/(?:前|最高|最大|最多|最贵|最低|最小|最少|最便宜)(?:的|各)?(\d+)笔|(?:^|[^\d])(\d+)笔(?:最高|最大|最贵|最低|最小|最便宜)/)
  if(rank) {
    check(p.metric==='entries' && p.limit===Number(rank[1]||rank[2]),'排名笔数不符')
    if(!(low && high)) check(!p.both && (p.order||'desc')===(low?'asc':'desc'),'排名方向不符')
  }
  const filters=leaves(p.where)
  if(fresh && ['排除','除去','不含','剔除','去掉'].some(word=>input.includes(word))) {
    check(JSON.stringify(p.where||{}).includes('"not":') || filters.some(c=>'extra' in c),'遗漏排除条件')
  }
  if(fresh && p.having && !filters.some(t=>'amount' in t)) check(!input.includes('单笔'),'不能将单笔金额用于分组合计')
  if(fresh && input.includes('占比')) check(p.share,'未指定占比分母')
  if(fresh && input.includes('同比')) check(p.compare==='year','未保留同比基期')
  if(fresh && input.includes('环比')) check(p.compare==='previous','未保留环比基期')
  if(p.compare==='previous' && /本月|这个月|当月|上个?月/.test(input) &&
     dayjs(p.end).diff(p.start,'day')===6) p.compare=baseline(p,true)
  if(p.compare==='previous' && /(?:本|这|上)周/.test(input) && dayjs(p.end).diff(p.start,'day')<6) {
    p.compare=[dayjs(p.start).subtract(7,'day').format('YYYY-MM-DD'),dayjs(p.end).subtract(7,'day').format('YYYY-MM-DD')]
  }
  const prior=fresh?[]:leaves(previous?.where)
  const values=(list:Condition[])=>list.flatMap(c=>'category' in c?[c.category]:'memo' in c?[c.memo]:'tag' in c?[c.tag]:[])
  for(const name of [...names.categories,...names.tags]) {
    if(input.includes(name)) check([...values(filters),...values(prior)].includes(name),'遗漏明确的分类或标签')
  }
  for(const c of filters) {
    if('tag' in c || 'memo' in c) {
      const word='tag' in c?c.tag:c.memo
      check(text.includes(word)||prior.some(old=>JSON.stringify(old)===JSON.stringify(c)))
    }
    if('category' in c && !text.includes(c.category) && !prior.some(old=>'category' in old && old.category===c.category)) {
      check(filters.length===1,'组合查询禁止凭空新增分类。追问只输出需要改变的维度，具体项目保留原词作为memo。')
    }
  }
  // ISO 日期端点不能参与金额比较或区间识别。
  const monetaryInput=input.replace(/\d{4}-\d{2}-\d{2}/g,' ')
  if(fresh && (input.includes('日常') || input.includes('额外'))) {
    check(filters.some(t=>'extra' in t),'日常与额外属于必选的extra属性条件')
  }
  if(fresh && p.limit && p.metric!=='entries' && input.match(/\d+笔/) && !input.includes('笔数'))
    check(false,'记录单位需要 metric=entries')
  // 只在同一个交集里核对上下界，不能把 any 或 not 下的端点拼成区间。
  const bounds=(c?:Condition):Bound[]=>!c?[]:'amount' in c?[c.amount]:'all' in c?c.all.flatMap(bounds):[]
  const matches=(list:Bound[],b:Bound)=>list.some(v=>v.op===b.op && v.value===b.value)
  const amounts=explicitAmounts(monetaryInput)
  const terms=bounds(p.where)
  const clauses:Condition[]=!p.where?[]:'all' in p.where?p.where.all:[p.where]
  const alternatives=clauses.flatMap(c=>'any' in c && c.any.every(v=>bounds(v).length)?c.any:[])
  if(amounts.length===1) {
    const candidates=p.having && !input.includes('单笔')?[...terms,p.having]:terms
    check(matches(candidates,amounts[0]))
  } else if(amounts.length>1) {
    if(monetaryInput.slice(amounts[0].index,amounts[amounts.length-1].index).includes('或')) {
      check(alternatives.length===amounts.length && amounts.every(b=>alternatives.some(c=>'amount' in c && matches([c.amount],b))))
    } else {
      interval(amounts)
      check(terms.length===amounts.length && amounts.every(b=>matches(terms,b)))
    }
  }
  const ranges=monetaryInput.replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?!\d)/g,n=>n.replace(/,/g,''))
  const pairs=[...ranges.matchAll(/(\d+(?:\.\d+)?)(?:元|块)?(?:到|至|~)(\d+(?:\.\d+)?)(?![\d年月日号天周])/g)]
  if(pairs.length) {
    const choices=pairs.length>1?alternatives.map(bounds):[terms]
    check(choices.length===pairs.length && choices.every(list=>list.length===2))
    for(const [,a,b] of pairs) check(choices.some(list=>matches(list,{op:'gte',value:Number(a)}) &&
      matches(list,{op:'lte',value:Number(b)})),'请完整保留金额闭区间')
  }
  return p as Plan
}
export const todayInShanghai=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10)
