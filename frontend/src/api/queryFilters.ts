import type { ExpenseQuery } from './expense'
import { useCategoryStore } from '@/stores/category'
import { formatNumberWithSeparator } from '@/utils/format'

export type Group = 'category' | 'month' | 'day' | 'week' | 'quarter' | 'year'
export type Metric = 'total' | 'count' | 'entries' | 'average' | 'dailyAverage' | 'monthlyAverage'
type Amount = Pick<ExpenseQuery, 'amountOperator' | 'amountValue' | 'ranges'>
export interface Query extends Amount {
  plan?: {start:string,end:string,group:Group,metric:Metric,share?:string,where?:unknown,limit?:number}
  patch?: {kind:string,value?:string,group?:Group,start?:string,end?:string}
  ledger?: import('./ledger').LedgerResult
  start: string
  end: string
  group: Group
  category: string
  keyword: string
  regular: boolean
  extraOnly?: boolean
  tag?: string
  tagId?: string
  categories?: string[]
  excludeCategories?: string[]
  tags?: string[]
  tagIds?: string[]
  excludeTags?: string[]
  excludeTagIds?: string[]
  tagMatch?: 'all' | 'any'
  excludeKeywords?: string[]
  entryIds?: string[]
  share?: boolean
  shareAll?: boolean
  metric?: Metric
  sort?: 'default' | 'growth' | 'rate' | 'value'
  limit?: number
  order?: 'asc' | 'desc'
  compareStart?: string
  compareEnd?: string
}

const symbols = { gt: '>', gte: '≥', lt: '<', lte: '≤', eq: '=' }
export function amountLabel(q: Amount) {
  if (q.ranges?.length) return '单笔 ' + q.ranges.map(r => {
    const [a,b] = r.slice(1,-1).split(',')
    if (a === b && r.startsWith('[') && r.endsWith(']')) return '= ' + a + ' 元'
    return (r.startsWith('[') ? '≥' : '>') + a + ' 且 ' + (r.endsWith(']') ? '≤' : '<') + b + ' 元'
  }).join(' 或 ')
  return q.amountOperator && q.amountValue !== undefined
    ? '单笔 ' + symbols[q.amountOperator] + ' ¥' + formatNumberWithSeparator(q.amountValue) : ''
}
export function filterLabel(q: Query) {
  if(q.ledger) return q.ledger.filter
  if(q.entryIds) return "查账入选明细"
  return [q.category || q.categories?.join('、'),
    q.excludeCategories?.length && '排除分类 ' + q.excludeCategories.join('、'),
    q.tag && '标签「' + q.tag + '」',
    q.tags?.length && '标签 ' + q.tags.join(q.tagMatch === 'all' ? ' 且 ' : ' 或 '),
    q.excludeTags?.length && '排除标签 ' + q.excludeTags.join('、'),
    amountLabel(q), q.keyword && '备注含「' + q.keyword + '」',
    q.excludeKeywords?.length && '排除备注 ' + q.excludeKeywords.join('、'),
    q.extraOnly ? '仅额外支出' : q.regular ? '不含额外支出' : '含额外支出'
  ].filter(Boolean).join(' · ')
}

function resolveCategory(name: string) {
  const store = useCategoryStore()
  const match = [...store.availableCategories, ...store.allCategoriesForMapping]
    .find(c => c.type === 'expense' && c.name === name)
  if (!match) throw Error('分类不可用：' + name)
  return match.id
}

export function queryFilters(q: Query, bucket?: string): ExpenseQuery {
  if ((q.tag && !q.tagId) || (q.extraOnly && q.regular) || q.tags?.length !== q.tagIds?.length ||
      q.excludeTags?.length !== q.excludeTagIds?.length) throw Error('筛选条件不完整')
  return {
    category: bucket || (q.category ? resolveCategory(q.category) : undefined),
    categories: bucket ? undefined : q.categories?.map(resolveCategory),
    excludeCategories:q.excludeCategories?.map(resolveCategory),
    tags:q.tagId ? [q.tagId] : q.tagIds, excludeTags:q.excludeTagIds, tagMatch:q.tagMatch,
    keyword:q.keyword || undefined, excludeKeywords:q.excludeKeywords,
    amountOperator:q.amountOperator, amountValue:q.amountValue, ranges:q.ranges,
    isExtra:q.extraOnly ? true : q.regular ? false : undefined, entryIds:q.entryIds
  }
}

// 分组链接可覆盖日期或分类，其余条件在支出页重新应用。
export function detailLink(q: Query, bucket?: string, startDate=q.start, endDate=q.end, entryIds?: string[]) {
  return { path: '/expenses', query: {
    startDate, endDate, source:'analysis', bucket, entryIds, categories:bucket ? undefined : q.categories,
    excludeCategories:q.excludeCategories, excludeKeywords:q.excludeKeywords,
    tag:q.tagId, tagIds:q.tagIds, tagNames:q.tags, tagMatch:q.tagMatch,
    excludeTagIds:q.excludeTagIds, excludeTags:q.excludeTags,
    amountOperator:q.amountOperator, amountValue:q.amountValue, ranges:q.ranges,
    keyword:q.keyword || undefined, extraOnly:q.extraOnly ? '1' : undefined, regular:q.regular ? '1' : undefined
  } }
}
export function routeFilters(params: Record<string, unknown>): Partial<Query> {
  const list = (key: string) => {
    const value = params[key]
    if (typeof value === 'string') return [value]
    if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  }
  const op = String(params.amountOperator)
  return {
    amountOperator:Object.keys(symbols).includes(op) ? op as Query['amountOperator'] : undefined,
    amountValue:params.amountValue != null ? Number(params.amountValue) : undefined,
    categories:list('categories'), excludeCategories:list('excludeCategories'), ranges:list('ranges'),
    tagIds:list('tagIds'), tags:list('tagNames'), tagMatch:params.tagMatch === 'all' ? 'all' : undefined,
    excludeTagIds:list('excludeTagIds'), excludeTags:list('excludeTags'),
    excludeKeywords:list('excludeKeywords'), entryIds:list('entryIds')
  }
}

export function queryFields(q: Query): Query {
  const { start,end,group,category,keyword,regular,extraOnly,tag,tagId,amountOperator,amountValue,
    categories,excludeCategories,tags,tagIds,excludeTags,excludeTagIds,tagMatch,excludeKeywords,ranges,
    share,shareAll,metric,sort,limit,order,compareStart,compareEnd } = q
  return { plan:q.plan,start,end,group,category,keyword,regular,extraOnly,tag,tagId,amountOperator,amountValue,
    categories,excludeCategories,tags,tagIds,excludeTags,excludeTagIds,tagMatch,excludeKeywords,ranges,
    share,shareAll,metric,sort,limit,order,compareStart,compareEnd }
}
