import { ledgerSummary } from './ledger'
import type { AssistantSession } from './expense'
import axios from '@/utils/axios'
import { useCategoryStore } from '@/stores/category'
import { formatNumberWithSeparator } from '@/utils/format'

import { type Query, detailLink, filterLabel, queryFields, queryFilters } from './queryFilters'
import { type Bucket, compute, periodBounds } from '@/utils/ledgerMath'
export { queryFields, type Query, type Group } from './queryFilters'
const money = (n:number) => formatNumberWithSeparator(n / 100)

export class QueryClarification extends Error {
  constructor(message:string, readonly pending?:string) { super(message) }
}
export async function parseSearch(text: string, previous?: Query, pending?:string): Promise<Query> {
  const store = useCategoryStore()
  if (!store.allCategoriesForMapping.length) await store.fetchAllCategoriesForMapping()
  const categories = store.allCategoriesForMapping.filter(c => c.type === 'expense').map(c => c.name)
  const history = previous?.plan ? { plan:previous.plan } : previous?.entryIds ? undefined : previous
  const { data } = await axios.post('/voice/assistant', { readOnly:true, text, pending, previous:history, categories }, { timeout:60000 })
  if (data.action !== 'query') throw new QueryClarification(data.message || '请换一种说法查询',data.pending)
  return queryFields(data)
}
function percent(rate:number | null) {
  return rate === null ? '基期为零，不算增幅' : (rate>0?'+':'') + Number(rate.toFixed(1)) + '%'
}
export async function summarize(q: Query, session?: AssistantSession) {
  const store = useCategoryStore()
  if(q.plan) return ledgerSummary(q,session)
  const filters = queryFilters(q)
  const entries = q.metric === 'entries'
  const comparing = Boolean(q.compareStart && q.compareEnd)
  const frequency = q.metric === 'count'
  const group = entries ? 'entry' : comparing ? 'category' :
    q.group === 'week' ? 'day' : q.group === 'quarter' ? 'month' : q.group
  const hasCategory = Boolean(filters.category || filters.categories?.length)
  const otherFilters = Boolean(q.tagId || q.tagIds?.length || q.amountOperator || q.ranges?.length || q.keyword ||
    q.excludeKeywords?.length || q.excludeCategories?.length || q.excludeTags?.length || q.regular || q.extraOnly)
  const shareAll = q.share && (q.shareAll || !hasCategory && otherFilters)
  const scopedShare = q.share && group === 'category' && !comparing && hasCategory && !shareAll
  async function load(start:string, end:string, all=false) {
    const { data } = await axios.get<{ rows:Bucket[] }>('/expenses/stats', { ...session, params:{
      ...(!all && { ...filters, ...(scopedShare && {category:undefined,categories:undefined}), tags:q.tagId || filters.tags }),
      group,startDate:start,endDate:end+'T23:59:59.999Z',
      ...(entries && { limit:q.limit || 10, order:q.order || 'desc' })
    } })
    return data.rows
  }
  const [data,baseline,all] = await Promise.all([
    load(q.start,q.end), comparing ? load(q.compareStart!,q.compareEnd!) : [],
    shareAll ? load(q.start,q.end,true) : undefined
  ])
  const selected = new Set(filters.categories || [filters.category])
  const result = compute(q,scopedShare ? data.filter(row=>selected.has(row._id)) : data,baseline)
  const denominator = (all || data).reduce((sum,row)=>sum+(frequency ? row.count : row.cents),0)
  const singleCategory = !!filters.category && !q.share && group === 'category'
  const shareLabel = (n:number) => denominator ? Number((100*n/denominator).toFixed(1))+'%' : '分母为零，无法计算'
  const { total,count,mean,divisor,previousTotal,previousCount,delta,rate } = result
  const names = new Map([...store.categories,...store.allCategoriesForMapping].map(c => [c.id,c.name]))
  const display = (n:number) => frequency ? n + ' 笔' : '¥' + money(n)
  const signed = (n:number) => (n>0?'+':n<0?'−':'') + display(Math.abs(n))
  const detail = detailLink(q,filters.category,q.start,q.end,entries ? data.map(b=>b._id) : undefined)
  const rows = result.rows.map(b => {
    const category = group === 'category' ? b._id : filters.category
    const time = !entries && group !== 'category'
    const { start,end } = time ? periodBounds(b._id,q) : q
    const label = entries ? (b.description || names.get(b.category || '') || '未分类') :
      !time ? names.get(b._id) || '未分类' : q.group === 'quarter' ? start.slice(0,4)+' Q'+Math.ceil(Number(start.slice(5,7))/3) :
        q.group === 'week' ? start.slice(5)+' 至 '+end.slice(5) : b._id
    const note = entries ? b.date?.slice(0,10) + ' · ' + (names.get(b.category || '') || '未分类') :
      comparing ? display(b.before) + ' → ' + display(b.value) + ' · ' + percent(b.rate) :
      q.metric === 'average' ? b.count + ' 笔 · 笔均' :
      singleCategory ? (frequency ? '¥' + money(b.cents) : b.count + ' 笔') :
      group === 'category' && denominator ?
        (frequency ? '¥' + money(b.cents) : b.count + ' 笔') + ' · 占 ' + shareLabel(b.value) : ''
    return { label,key:b._id,note,count:b.count,width:b.width,delta:b.delta,
      value:comparing ? signed(b.delta) : display(b.value),
      detail:detailLink(q,category,start,end,entries ? [b._id] : undefined),
      previous:comparing ? detailLink(q,category,q.compareStart,q.compareEnd) : undefined }
  })
  const top = rows.find(r=>r.width === 100)
  const bucket = result.rows.find(r=>r.width === 100)
  const range = [q.start+' 至 '+q.end,filterLabel(q)].join(' · ')
  const rank = q.order === 'asc' ? '最低' : '最高'
  let insight = !count ? '没有匹配的支出' : !top || !bucket ? '匹配支出合计为零' :
    top.label+' 最高，占 '+Math.round(100*bucket.value/(frequency ? count : total))+'%'
  let headline = '¥' + money(total)
  if (comparing) {
    headline = delta === 0 ? '与基期持平' :
      (frequency ? delta > 0 ? '增加 ' : '减少 ' : delta > 0 ? '多花 ' : '少花 ') + display(Math.abs(delta))
    insight = '基期 ' + q.compareStart + ' 至 ' + q.compareEnd + ' · ' + display(frequency ? previousCount : previousTotal) +
      ' → ' + display(frequency ? count : total) + ' · ' + percent(rate)
    const drivers = rows.filter(r => delta < 0 ? r.delta < 0 : r.delta > 0)
      .sort((a,b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0,2)
    if (delta && drivers.length) insight += '。' + (delta < 0 ? '主要减少' : '主要增加') + '在' +
      drivers.map(r => r.label + ' ' + r.value).join('、')
    if (q.sort === 'rate') insight += '。按变化率排序，零基期列在最后'
  } else if (entries) {
    insight = '按单笔金额从' + (q.order === 'asc' ? '低到高' : '高到低') + '，最多 ' + (q.limit || 10) + ' 笔。合计仅含入选账单'
  } else if (['monthlyAverage','dailyAverage','average'].includes(q.metric || '')) {
    const unit = q.metric === 'monthlyAverage' ? '月' : q.metric === 'dailyAverage' ? '日' : '笔'
    headline = unit + '均 ¥' + money(mean)
    insight = !divisor ? '没有匹配支出，无法计算笔均' : '合计 ¥'+money(total)+' ÷ '+divisor+' '+unit+(unit==='笔'?'':'，含零消费周期，首尾按所选日期计算')
  } else {
    if (singleCategory && count) insight = frequency ? '合计 ¥' + money(total) : '笔均 ¥' + money(mean)
    if (shareAll) insight = '占同期全部支出的 ' + shareLabel(frequency ? count : total) + '，同期共 ' + display(denominator)
    else if (scopedShare) insight = '占相同条件下全部分类的 ' + shareLabel(frequency ? count : total) + '，全部分类共 ' + display(denominator)
    if (frequency) headline = count + ' 笔'
    if (!q.share && (q.limit || q.sort === 'value')) insight = '按' + (frequency?'笔数':'金额') + '排序，' + rank + '在前' +
      (q.limit ? '，展示前 '+q.limit+' 项，合计含全部匹配项' : '')
  }
  const singlePeak = !q.share && !entries && !comparing && q.limit === 1 && rows.length === 1 &&
    (!q.metric || q.metric === 'total' || frequency)
  if (singlePeak) {
    headline = rows[0].label + ' ' + rows[0].value
    const unit = {category:'分类',month:'月份',day:'日期',week:'周',quarter:'季度',year:'年份'}[q.group]
    insight = (frequency ? '笔数' : '金额') + rank + '的' + unit + '，所有匹配支出共 ' + display(frequency ? count : total)
  }
  return { rows, detail, range, count, total:money(total), headline, insight, comparing, singlePeak,
    previous:comparing ? detailLink(q,filters.category,q.compareStart,q.compareEnd) : undefined,
    advanced:singlePeak || comparing || entries || (!!q.metric && q.metric !== 'total'), entries }
}
