import type { AssistantSession } from './expense'
import axios from '@/utils/axios'
import dayjs from '@/utils/dayjs'
import { useCategoryStore } from '@/stores/category'
import { formatNumberWithSeparator } from '@/utils/format'

export type Group = 'category' | 'month' | 'day'
export interface Query {
  start: string
  end: string
  group: Group
  category: string
  keyword: string
  regular: boolean
}
type Bucket = { _id: string; cents: number; count: number }
const money = (n: number) => formatNumberWithSeparator(n / 100)
export function categoryId(q: Query) {
  const store = useCategoryStore()
  if (!q.category) return undefined
  const match = [...store.availableCategories, ...store.allCategoriesForMapping]
    .find(c => c.type === 'expense' && c.name === q.category)
  if (!match) throw Error('分类不可用')
  return match.id
}
export async function parseSearch(text: string, previous?: Query): Promise<Query> {
  const store = useCategoryStore()
  if (!store.allCategoriesForMapping.length) await store.fetchAllCategoriesForMapping()
  const categories = store.allCategoriesForMapping.filter(c => c.type === 'expense').map(c => c.name)
  const { data } = await axios.post('/voice/assistant', { readOnly: true, text, previous, categories }, { timeout: 60000 })
  if (data.action !== 'query') throw Error(data.message || '请换一种说法查询')
  const { start, end, group, category, keyword, regular } = data
  return { start, end, group, category, keyword, regular }
}
export async function summarize(q: Query, session?: AssistantSession) {
  const store = useCategoryStore()
  const category = categoryId(q)
  const { data } = await axios.get<{ rows: Bucket[] }>('/expenses/stats', { ...session, params: {
    group: q.group, startDate: q.start, endDate: q.end + 'T23:59:59.999Z',
    category, keyword: q.keyword || undefined, isExtra: q.regular ? false : undefined
  } })
  const buckets = data.rows
  const names = new Map([...store.categories, ...store.allCategoriesForMapping].map(c => [c.id,c.name]))
  if (q.group === 'category') buckets.sort((a,b) => b.cents - a.cents)
  const total = buckets.reduce((n,b) => n + b.cents, 0)
  const count = buckets.reduce((n,b) => n + b.count, 0)
  const peak = Math.max(0, ...buckets.map(b => b.cents))
  const rows = buckets.map(b => {
    const label = q.group === 'category' ? names.get(b._id) || '未分类' : b._id
    let startDate = q.start
    let endDate = q.end
    if (q.group === 'day') startDate = endDate = b._id
    if (q.group === 'month') {
      startDate = [q.start, b._id + '-01'].sort()[1]
      endDate = [q.end, dayjs(b._id + '-01').endOf('month').format('YYYY-MM-DD')].sort()[0]
    }
    const detail = { path: '/expenses', query: {
      startDate, endDate, bucket: q.group === 'category' ? b._id : category,
      keyword: q.keyword || undefined, regular: q.regular ? '1' : undefined, source: 'analysis'
    } }
    return { label, key: b._id, detail, value: money(b.cents), width: 100*b.cents/(peak || 1), count: b.count }
  })
  const range = [q.start + ' 至 ' + q.end, q.category, q.keyword, q.regular ? '不含额外支出' : '含额外支出'].filter(Boolean).join(' · ')
  const top = rows.find(r => r.width === 100)
  let insight = top && total ? top.label + ' 最高，占 ' + Math.round(100*peak/total) + '%' : '没有匹配的支出'
  if (q.group !== 'category' && rows.length > 1) {
    const last = buckets[buckets.length-1]
    const delta = last.cents - buckets[0].cents
    insight += '。' + last._id + ' 比 ' + buckets[0]._id + (delta >= 0 ? ' 多 ' : ' 少 ') + '¥' + money(Math.abs(delta))
  }
  return { rows, range, count, total: money(total), insight }
}
