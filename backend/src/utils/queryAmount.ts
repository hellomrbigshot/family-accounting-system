// 明确的金额比较以原文为准，避免模型漏掉条件或混淆严格与包含边界。
const operators = {
  不超过: 'lte', 不高于: 'lte', 至多: 'lte', 小于等于: 'lte', '<=': 'lte', '≤': 'lte',
  不低于: 'gte', 不少于: 'gte', 至少: 'gte', 大于等于: 'gte', '>=': 'gte', '≥': 'gte',
  超过: 'gt', 大于: 'gt', 高于: 'gt', 多于: 'gt', '>': 'gt',
  小于: 'lt', 低于: 'lt', 少于: 'lt', 不到: 'lt', '<': 'lt',
  等于: 'eq', 正好: 'eq', '=': 'eq', 以上: 'gte', 以下: 'lte', 以内: 'lte'
} as const
type Operator = typeof operators[keyof typeof operators]
const comparison = new RegExp(Object.keys(operators).join('|'), 'g')
// 新增与查询共用金额比较词，防止模型把阈值识别成消费。
const amountComparison = new RegExp(Object.keys(operators).filter(word => word !== '正好').join('|'))
export function hasAmountComparison(text: string) {
  return amountComparison.test(text.normalize('NFKC'))
}

const number = /(?:人民币)?[¥￥]?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(千|万)?(?:块钱|块|元)?/
const following = new RegExp('^' + number.source + '(?![\\d年月日号天周笔次人%角分百千万]|[.,]\\d)')
const preceding = new RegExp('(?<![\\d.,])' + number.source + '$')

// 分别读取每个比较词紧邻的金额，避免只校验其中一端。
export function explicitAmounts(input:string) {
  const amounts:{op:Operator,value:number,index:number}[]=[]
  if (/清除筛选|不限金额|取消金额|所有金额/.test(input)) return amounts
  for (const match of input.matchAll(comparison)) {
    const [word] = match
    const index = match.index!
    const left = input.slice(0,index)
    if (/(?:合计|总额|总计|总和|总支出|累计|平均|人均|不|未|没)$/.test(left)) continue
    const parsed = /以上|以下|以内/.test(word) ? preceding.exec(left) : following.exec(input.slice(index + word.length))
    if (!parsed) continue
    const multiplier = parsed[2] === '万' ? 10000 : parsed[2] === '千' ? 1000 : 1
    const value = Number(parsed[1].replace(/,/g,'')) * multiplier
    if (Number.isSafeInteger(Math.round(value * 100))) {
      amounts.push({index,op:operators[word as keyof typeof operators],value:Number(value.toFixed(2))})
    }
  }
  return amounts
}
