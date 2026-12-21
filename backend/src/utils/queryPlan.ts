import { analysisPlan, recentMonths, validPeriod } from './analysisPlan'
import { scopePlan } from './queryScope'
import dayjs from 'dayjs'
import { queryAmount } from './queryAmount'

type Tag = { id: string, name: string }
const fields = new Set(['action', 'start', 'end', 'group', 'category', 'tag', 'keyword', 'regular',
  'extraOnly', 'amountOperator', 'amountValue', 'categories', 'excludeCategories','tags','tagMatch',
  'excludeTags','excludeKeywords','ranges','metric','limit','order','sort','compareStart','compareEnd'])
const ask = (message: string) => ({ action: 'ask' as const, message })

// 只重算完整的常用时段。“今年五月”等更具体的日期不能扩成全年。
function period(text: string, today: string) {
  const now = dayjs(today)
  const dates = (start: dayjs.Dayjs, end = now) => ({
    start: start.format('YYYY-MM-DD'), end: end.format('YYYY-MM-DD')
  })
  const months = recentMonths(text)
  if (months > 0) return dates(now.subtract(months - 1,'month').startOf('month'))
  if (/这个月|本月|当月/.test(text) && /上个?月/.test(text)) return dates(now.startOf('month'))
  if (/今年/.test(text) && /去年/.test(text) && !/月/.test(text)) return dates(now.startOf('year'))
  if (/本季度|这个季度|上季度|上个季度/.test(text)) {
    const first = now.startOf('month').subtract(now.month() % 3, 'month')
    return /上个?季度/.test(text) && !/本季度|这个季度/.test(text) ? dates(first.subtract(3,'month'), first.subtract(1,'day')) : dates(first)
  }
  const recent = text.match(/(?:最近|过去|近)(\d+)天/)
  if (recent && Number(recent[1]) > 0) return dates(now.subtract(Number(recent[1]) - 1, 'day'))
  if (/本周|这周|上周/.test(text)) {
    const monday = now.subtract((now.day() + 6) % 7, 'day')
    return /上周/.test(text) && !/本周|这周/.test(text) ? dates(monday.subtract(7, 'day'), monday.subtract(1, 'day')) : dates(monday)
  }
  if (/近半年/.test(text)) return dates(now.subtract(5, 'month').startOf('month'))
  const month = text.match(/(?:(今年|去年|\d{4}年))?(1[0-2]|0?[1-9])月(?!份?\d|份?[一二三四五六七八九十]|初|底|末|上旬|下旬|中旬)/)
  if (month && !/至|到|和|、|[-~]|近\d+月|过去\d+月/.test(text) && !/\d+日|\d+号/.test(text)) {
    const year = month[1] === '去年' ? now.year() - 1 : parseInt(month[1]) || now.year()
    const start = now.startOf('year').year(year).month(Number(month[2]) - 1)
    return dates(start, start.isSame(now, 'month') ? now : start.endOf('month'))
  }
  if (/[零一二三四五六七八九十\d]+[年月日号]|第[一二三四1-4]季度|月初|月底|上旬|下旬|周末|工作日|星期|上半年|下半年/.test(text)) return
  if (/今天|今日/.test(text)) return dates(now)
  if (/昨天|昨日/.test(text)) {
    const yesterday = now.subtract(1, 'day')
    return dates(yesterday, yesterday)
  }
  if (/本月|这个月|当月/.test(text)) return dates(now.startOf('month'))
  if (/上个?月/.test(text)) return dates(now.subtract(1, 'month').startOf('month'), now.subtract(1, 'month').endOf('month'))
  if (/今年|本年/.test(text)) return dates(now.startOf('year'))
  if (/去年/.test(text)) return dates(now.subtract(1, 'year').startOf('year'), now.subtract(1, 'year').endOf('year'))
}

export function unsupportedQuery(text: string) {
  if (/周[一二三四五六日天]|每星期|中位数|人均|按标签|按商家|按成员|按人|工作日|周末/.test(text)) {
    return '暂不支持这个统计口径。可以按分类、天、周、月、季度或年统计。'
  }
  if (/预算剩余|剩余预算|还[能可]花|收入|结余|余额/.test(text)) return '这里只统计支出，无法据此计算收入、余额或剩余预算。'
}

export function isFollowUp(text: string) {
  return /保持|其中|再看|换成|改为|改成|排除额外|只看|只统计|^那|呢[？?。]?$|^按[天月日周季年]|^(?:排除|去掉|不含|备注不含|备注不包含)|^同比|^环比|^再按|^按分类|清除筛选|不限|取消金额/.test(text)
}

export function queryPlan(plan: any, categories: string[], text: string, previous: any,
  tags: Tag[], today = dayjs().format('YYYY-MM-DD')) {
  const excluded: string[] = []
  const positive = text.replace(/(?:(?:排除|不含|去掉)备注(?:里|中)?(?:包含|含有|含|是|为)?|备注(?:里|中)?(?:不含|不包含))[“「"]([^”」"]+)[”」"]/g,
    (_, word) => { excluded.push(word); return '' })
  const quoted = positive.match(/备注(?:里|中)?(?:包含|含有|含|是|为)?[“「"]([^”」"]+)[”」"]/)
  const subject = quoted ? positive.replace(quoted[0], '') : positive
  const unsupported = unsupportedQuery(subject)
  if (unsupported) return ask(unsupported)
  if (Object.keys(plan).some(key => !fields.has(key) && plan[key] != null) ||
      ['category','tag','keyword'].some(key => plan[key] != null && typeof plan[key] !== 'string') ||
      ['regular','extraOnly'].some(key => plan[key] != null && typeof plan[key] !== 'boolean')) {
    return ask('有筛选条件无法识别，请简化问题后重试。')
  }
  const follow = Boolean(previous && isFollowUp(text.trim()))
  const prior = follow ? previous : {}
  const clear = /清除筛选/.test(subject)
  const time = period(subject, today)
  const usePriorDate = follow && prior.start && !/今年|去年|\d+年|月\d|\d+月|本周|这周|上周|最近|过去|本季度|上季度|近\d/.test(subject)
  const { start, end } = time || (usePriorDate ? prior : plan)
  if (!validPeriod(start,end)) return ask('请指定有效的起止日期，跨度不超过 730 天。')
  // 清除时忽略模型照抄的排名、比较等设置，保留时间和分组。
  const analysis = analysisPlan(subject,clear ? { group:prior.group || plan.group } : plan,clear ? {} : prior,start,end,today)
  if (!analysis) return ask('请明确统计方式。单笔排行最多 100 笔，对比需要两个有效时段。')
  if (excluded.length) {
    if (plan.excludeKeywords != null && !Array.isArray(plan.excludeKeywords)) return ask('请确认排除的备注。')
    plan = { ...plan, excludeKeywords:[...new Set([...excluded,...(plan.excludeKeywords || [])])] }
    if (excluded.includes(plan.keyword)) plan.keyword = ''
  }
  const filters = scopePlan(subject,plan,prior,categories,tags)
  if (!filters) return ask('请确认要包含或排除的分类、标签或备注，使用账本中的完整名称。')
  const { category, tag: tagName } = filters

  const amount = queryAmount(subject, plan, follow ? prior : undefined)
  if (!amount) return ask('请指定明确的单笔金额条件，例如“超过5000元”或“100到500元”。')
  let keyword = clear || /不限备注/.test(text) ? '' : quoted?.[1] || prior.keyword || plan.keyword || ''
  if (typeof keyword !== 'string') return ask('请说明要匹配的备注。')
  keyword = keyword.trim()
  if (!/备注|关键词|关键字/.test(text)) {
    const numeric = keyword.replace(/^[¥￥]|元$|块钱?$|,/g, '')
    if (keyword === category || keyword === tagName || filters.categories?.includes(keyword) || filters.excludeCategories?.includes(keyword) || filters.tags?.includes(keyword) || (numeric && Number(numeric) === amount.amountValue)) keyword = ''
  }
  if (/备注|关键词|关键字/.test(positive) && !keyword && !filters.excludeKeywords?.length && !/不限备注/.test(text)) return ask('请用引号标明备注关键词。')

  const scope = subject.replace(/(?:排除|不包含|不包括|不要|不看|不算|不统计|不含|去掉|除了|非)(日常|额外)/g,
    (_, kind) => kind === '额外' ? '仅日常' : '仅额外')
  const all = clear || /含额外|包括额外|日常和额外|额外和日常|不限类型/.test(scope)
  const regularOnly = !all && scope.includes('日常')
  const extras = !all && scope.includes('额外')
  const fallback = follow ? prior : plan
  const regular = !all && (regularOnly || (!extras && fallback.regular === true))
  const extraOnly = !all && (extras || (!regularOnly && fallback.extraOnly === true))
  if (!category && Object.keys(filters).length === 1 && !keyword && !amount.amountOperator && !amount.ranges &&
      !follow && !clear && !extras && !regularOnly && !analysis.compareStart && analysis.metric === 'total' &&
      analysis.sort === 'default' && !/按周|每周|季度|按年|每年|近.{1,3}个月/.test(subject)) {
    // 模型只返回日期和分组时，检查是否还有未落实的查询对象。
    const remaining = subject
      .replace(/(?:最近|过去|近)\d+(?:个)?[天月年周]|\d{1,4}[-年/月日号]|上个月|这个月|近半年|今年|去年|本年|本月|上月|当月|本周|上周|这周|今天|昨天|今日|昨日/g, '')
      .replace(/每月|每天|按月|按日|按天|各分类|按分类|全部分类|所有分类|分类|趋势|帮我|看看|查询|查一下|统计|分析|一下|开销|消费|支出|花费|花了|花销/g, '')
      .replace(/总计|合计|一共|总共|多少|总额|金额|明细|账单|记录|情况|分布|占比|哪些|几笔|[花钱笔的我了共查有是吗呢呀啊看总和各每]|[\s，。？！,.?!]/g, '')
    if (remaining.length >= 2 && !all) return ask('有条件没有匹配到分类、标签或备注，请写明分类名、标签名或备注关键词。')
  }
  if (regular && extraOnly) return ask('请确认要查日常支出、额外支出还是全部支出。')
  return { action: 'query' as const, ...analysis, ...filters, keyword, regular, extraOnly, ...amount }
}
