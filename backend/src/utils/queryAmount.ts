// 明确的金额比较以原文为准，避免模型漏掉条件或混淆严格与包含边界。
const operators = {
  不超过: 'lte', 不高于: 'lte', 至多: 'lte', 小于等于: 'lte', '<=': 'lte', '≤': 'lte',
  不低于: 'gte', 不少于: 'gte', 至少: 'gte', 大于等于: 'gte', '>=': 'gte', '≥': 'gte',
  超过: 'gt', 大于: 'gt', 高于: 'gt', 多于: 'gt', '>': 'gt',
  小于: 'lt', 低于: 'lt', 少于: 'lt', 不到: 'lt', '<': 'lt',
  等于: 'eq', 正好: 'eq', '=': 'eq', 以上: 'gte', 以下: 'lte', 以内: 'lte'
} as const
type Operator = typeof operators[keyof typeof operators]
type Filter = { amountOperator: Operator, amountValue: number, ranges: string[] }
const comparison = new RegExp(Object.keys(operators).join('|'), 'g')
// 新增与查询共用金额比较词，防止模型把阈值识别成消费。
const amountComparison = new RegExp(Object.keys(operators).filter(word => word !== '正好').join('|'))
export function hasAmountComparison(text: string) {
  return amountComparison.test(text.normalize('NFKC'))
}

const number = /(?:人民币)?[¥￥]?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(千|万)?(?:块钱|块|元)?/
const following = new RegExp('^' + number.source + '(?![\\d年月日号天周笔次人%角分百千万]|[.,]\\d)')
const preceding = new RegExp('(?<![\\d.,])' + number.source + '$')

function validated(source: unknown): Partial<Filter> | null {
  if (!source || typeof source !== 'object') return {}
  const { amountOperator, amountValue } = source as Partial<Filter>
  if (amountOperator == null && amountValue == null) return {}
  if (!amountOperator || !Object.values(operators).includes(amountOperator) ||
      typeof amountValue !== 'number' || amountValue < 0 || !Number.isSafeInteger(Math.round(amountValue * 100)) ||
      Number(amountValue.toFixed(2)) !== amountValue) return null
  return { amountOperator, amountValue }
}

// {} 表示不筛选，null 表示无法安全表达，需请用户澄清。
export function queryAmount(text: string, plan: unknown, previous?: unknown): Partial<Filter> | null {
  const input = text.normalize('NFKC').replace(/\s/g, '')
  if (/清除筛选|不限金额|取消金额|所有金额/.test(input)) return {}
  const matches = [...input.matchAll(comparison)]
  // 千分位只在合法数字内去除，不能把两段区间间的逗号吞掉。
  const normalized = input.replace(/(?<!\d),/g,'，').replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?!\d)/g, n => n.replace(/,/g,''))
  const pair = /(?<![\d.,-])(\d+(?:\.\d{1,2})?)(?:元|块钱?)?(到|至|~|-|与|和|或)(\d+(?:\.\d{1,2})?)(元|块钱?|之间)(?!\d)/g
  const intervals = [...normalized.matchAll(pair)]
  const ranges: string[] = []
  if (intervals.length) {
    if (matches.length || /(?:合计|总额|累计|总支出|平均)在?\d/.test(normalized)) return null
    for (const match of intervals) {
      const [,a,join,b] = match
      const between = normalized.slice(0,match.index).endsWith('介于') ||
        match[0].endsWith('之间') || normalized.slice(match.index! + match[0].length).startsWith('之间')
      if (/与|和|或/.test(join) && !between) ranges.push('[' + a + ',' + a + ']', '[' + b + ',' + b + ']')
      else ranges.push('[' + a + ',' + b + ']')
    }
    if (/\d(?:元|块|万|千)/.test(normalized.replace(pair,''))) return null
  } else if (matches.length === 2 && !/或/.test(input)) {
    const first = queryAmount(input.slice(0,matches[1].index),{})
    const last = queryAmount(input.slice(matches[1].index),{})
    const lower = [first,last].find(f => f?.amountOperator?.startsWith('g'))
    const upper = [first,last].find(f => f?.amountOperator?.startsWith('l'))
    if (!lower || !upper) return null
    ranges.push((lower.amountOperator === 'gt' ? '(' : '[') + lower.amountValue + ',' +
      upper.amountValue + (upper.amountOperator === 'lt' ? ')' : ']'))
  } else if (matches.length > 1) return null
  else if (!matches.length) {
    const next = (plan as Partial<Filter>).ranges
    const proposed = Array.isArray(next) && !next.length ? (previous as Partial<Filter>)?.ranges : next ?? (previous as Partial<Filter>)?.ranges
    if (proposed != null) {
      if (!Array.isArray(proposed) || proposed.length > 8) return null
      ranges.push(...proposed)
    }
  }
  if (ranges.length) {
    if (ranges.length > 8 || ranges.some(r => {
      if (typeof r !== 'string' || !/^[[(]\d{1,10}(?:\.\d{1,2})?,\d{1,10}(?:\.\d{1,2})?[)\]]$/.test(r)) return true
      const [lo,hi] = r.slice(1,-1).split(',').map(Number)
      return lo > hi || (lo === hi && (!r.startsWith('[') || !r.endsWith(']')))
    })) return null
    return { ranges }
  }
  if (matches.length) {
    const [word] = matches[0]
    const index = input.indexOf(word)
    const left = input.slice(0, index)
    const right = input.slice(index + word.length)
    if (/(?:合计|总额|总计|总和|总支出|累计|平均|人均|不|未|没)$/.test(left)) return null
    const parsed = /以上|以下|以内/.test(word) ? preceding.exec(left) : following.exec(right)
    if (!parsed) return null
    const multiplier = parsed[2] === '万' ? 10000 : parsed[2] === '千' ? 1000 : 1
    const value = Number(parsed[1].replace(/,/g, '')) * multiplier
    return validated({ amountOperator: operators[word as keyof typeof operators], amountValue: Number(value.toFixed(2)) })
  }
  if (previous && !/金额|元|块/.test(input)) {
    const prior = validated(previous)
    if (prior?.amountOperator) return prior
  }
  const filter = validated(plan)
  if (!filter || filter.amountOperator) return filter
  if (/\d+(?:元|块)/.test(input)) return null
  return {}
}
