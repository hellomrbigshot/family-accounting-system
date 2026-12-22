import type { AssistantSession } from './expense'
import { detailLink, type Query } from './queryFilters'
import axios from '@/utils/axios'
import { formatNumberWithSeparator } from '@/utils/format'

type Row = {
  label:string, note:string, count:number, ids:string[], previous:string[], value:number, before:number, rate:number|null
}
export type LedgerResult = {
  plan:NonNullable<Query['plan']>, filter:string, scope:string, rows:Row[], ids:string[], previous:string[],
  extra?:boolean, count:number, total:number, before:number, base?:[string,string], denominator:number, divisor:number, mean:number|null
}

export async function resolveLedger(q:Query,session?:AssistantSession, refresh=false) {
  if(!q.plan) throw Error('缺少计划')
  if(!refresh && q.ledger && !q.patch) return q.ledger
  const {data}=await axios.post<LedgerResult>('/voice/ledger',{plan:q.plan,patch:q.patch},session)
  Object.assign(q,{plan:data.plan,patch:undefined,ledger:data,entryIds:data.ids,start:data.plan.start,
    end:data.plan.end,group:data.plan.group,metric:data.plan.metric,regular:data.extra===false,extraOnly:data.extra===true,share:!!data.plan.share})
  return data
}

const money=(n:number)=>formatNumberWithSeparator(n/100)
const percent=(n:number|null)=>n===null?'分母为零，无法计算':n.toFixed(1)+'%'
export async function ledgerSummary(q:Query,session?:AssistantSession) {
  const d=await resolveLedger(q,session)
  const p=d.plan
  const count=d.count
  const comparing=!!d.base
  const entries=p.metric==='entries'
  const frequency=p.metric==='count'
  const display=(n:number)=>frequency?n+' 笔':'¥'+money(n)
  const current=frequency?count:d.total
  const link=(ids:string[],period=[p.start,p.end])=>detailLink({start:period[0],end:period[1],category:'',keyword:'',regular:false,group:p.group},undefined,period[0],period[1],ids)
  const size=(r:Row)=>comparing?Math.abs(r.value-r.before):r.value
  const peak=Math.max(1,...d.rows.map(size))
  const rows=d.rows.map((r,i)=>({
    key:String(i),label:r.label,count:r.count,delta:r.value-r.before,width:100*size(r)/peak,
    note:comparing?display(r.before)+' → '+display(r.value)+' · '+percent(r.rate):r.note,
    value:comparing?display(r.value-r.before):display(r.value),detail:link(r.ids),
    previous:comparing?link(r.previous,d.base):undefined
  }))
  let headline=display(current)
  let insight=d.scope
  const singlePeak=!entries&&!comparing&&p.limit===1&&rows.length===1&&!p.share && ['count','total'].includes(p.metric)
  if(comparing) {
    headline=display(d.before)+' → '+display(current)
    insight+=' · 基期 '+d.base!.join(' 至 ')+' · 变化率 '+percent(d.before?100*(current-d.before)/d.before:null)
  } else if(p.share) {
    headline=percent(d.denominator?100*current/d.denominator:null)
    insight+=' · '+display(current)+' ÷ '+(p.share==='all'?'同期全部':'相同条件全部分类')+' '+display(d.denominator)
  } else if(['average','dailyAverage','monthlyAverage'].includes(p.metric)) {
    const unit=p.metric==='average'?'笔':p.metric==='dailyAverage'?'日':'月'
    headline=unit+'均 '+(d.mean===null?'无法计算':display(d.mean))
    insight+=' · '+display(d.total)+' ÷ '+d.divisor+' '+unit+(unit==='笔'?'':'，含零消费周期')
  } else if(singlePeak) {
    headline=rows[0].label+' '+rows[0].value
    insight+=' · 合计 '+display(current)
  }
  if(!count) insight='没有匹配支出 · '+insight
  return {rows,detail:link(d.ids),range:[p.start+' 至 '+p.end,d.filter].join(' · '),count,total:money(d.total),
    headline,insight,comparing,singlePeak,previous:comparing?link(d.previous,d.base):undefined,advanced:true,entries}
}
