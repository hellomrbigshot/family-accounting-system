import type { Query } from '../api/queryFilters'

export type Bucket = {
  _id:string
  cents:number
  count:number
  date?:string
  category?:string
  description?:string
}

const dayMs = 86400000
const iso = (ms:number) => new Date(ms).toISOString().slice(0,10)
const months = (s:string) => Number(s.slice(0,4))*12 + Number(s.slice(5,7))
const sum = (rows:Bucket[], key:'cents'|'count') => rows.reduce((n,r) => n+r[key],0)
const average = (n:number, d:number) => d ? Math.round(n/d) : 0

export function periodBounds(key:string, q:Query) {
  const year = Number(key.slice(0,4))
  const month = Number(key.slice(5,7)) || 1
  let start = key
  let end = key
  if (q.group === 'week') {
    const monday = Date.parse(key) - ((new Date(key).getUTCDay()+6)%7)*dayMs
    start = iso(monday)
    end = iso(monday + 6*dayMs)
  } else if (['month','quarter','year'].includes(q.group)) {
    const span = q.group === 'year' ? 12 : q.group === 'quarter' ? 3 : 1
    const first = Math.floor((month-1)/span)*span
    start = iso(Date.UTC(year,first,1))
    end = iso(Date.UTC(year,first+span,0))
  }
  return { start:start < q.start ? q.start : start, end:end > q.end ? q.end : end }
}

function combine(q:Query, input:Bucket[]) {
  if (q.metric === 'entries' || !['week','quarter'].includes(q.group)) return input
  const merged = new Map<string,Bucket>()
  for (const row of input) {
    const id = periodBounds(row._id,q).start
    const b = merged.get(id) || { _id:id, count:0, cents:0 }
    b.cents += row.cents
    b.count += row.count
    merged.set(id,b)
  }
  return [...merged.values()]
}

export function change(current:number, previous:number) {
  const delta = current - previous
  return { delta, rate: previous === 0 ? null : 100*delta/previous }
}

// 先按所有命中项计算总体，分类排行仅截取展示行。单笔排行由数据库先限制笔数。
export function compute(q: Query, input:Bucket[], baseline:Bucket[] = []) {
  const rows = combine(q,input)
  const total = sum(rows,'cents')
  const count = sum(rows,'count')
  const previousTotal = sum(baseline,'cents')
  const previousCount = sum(baseline,'count')
  const divisor = q.metric === 'monthlyAverage' ? months(q.end)-months(q.start)+1 :
    q.metric === 'dailyAverage' ? (Date.parse(q.end)-Date.parse(q.start))/dayMs+1 : count
  const value = (b:Bucket) => q.metric === 'count' ? b.count :
    q.metric === 'average' ? average(b.cents,b.count) : b.cents
  const prior = new Map(baseline.map(b => [b._id,b]))
  const current = new Map(rows.map(b => [b._id,b]))
  const empty = { cents:0, count:0 }
  const items = [...new Set([...current.keys(),...prior.keys()])].map(key => {
    const b = current.get(key) || { ...empty,_id:key }
    const old = prior.get(key) || { ...empty,_id:key }
    const before = value(old)
    return { ...b, value:value(b), before, ...change(value(b),before) }
  })
  if (q.metric !== 'entries' && (q.compareStart || q.group === 'category' || q.limit || q.sort === 'value')) {
    const score = (b:typeof items[number]) => q.sort === 'rate' ? b.rate :
      q.compareStart ? (q.sort === 'growth' ? b.delta : Math.abs(b.delta)) : b.value
    items.sort((a,b) => {
      const x = score(a), y = score(b)
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1
      return (x-y) * (q.order === 'asc' ? 1 : -1)
    })
  }
  const selected = items.slice(0,q.limit || items.length)
  const size = (b:typeof items[number]) => q.compareStart ? Math.abs(b.delta) : b.value
  const peak = Math.max(0,...selected.map(size))
  const diff = q.metric === 'count' ? change(count,previousCount) : change(total,previousTotal)
  return { total,count,previousTotal,previousCount,divisor,mean:average(total,divisor),...diff,
    rows:selected.map(b => ({ ...b,width:peak ? size(b)*100/peak : 0 })) }
}
