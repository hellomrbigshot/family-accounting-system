import dayjs from 'dayjs'

export const validDate = (value: unknown): value is string => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).format('YYYY-MM-DD') === value

export function validPeriod(start: string, end: string) {
  return validDate(start) && validDate(end) && start <= end && dayjs(end).diff(start, 'day') <= 730
}

function numberOf(value: string) {
  if (/^\d+$/.test(value)) return Number(value)
  const digits = '零一二三四五六七八九'
  const [tens, ones] = value.replace('两','二').split('十')
  return ones === undefined ? digits.indexOf(tens) : 10 * (tens ? digits.indexOf(tens) : 1) + digits.indexOf(ones)
}

const iso = (d: dayjs.Dayjs) => d.format('YYYY-MM-DD')
export function recentMonths(text: string) {
  if (/近半年/.test(text)) return 6
  const match = text.match(/(?:最近|过去|近)([一二两三四五六七八九十\d]+)个?月/)
  return match ? numberOf(match[1]) : 0
}

function priorPeriod(start: string, end: string, annual: boolean, text: string) {
  const a = dayjs(start)
  const b = dayjs(end)
  const full = a.date() === 1 && b.date() === b.daysInMonth()
  if (annual || /今年|本年|去年/.test(text) && !/月|季度|周/.test(text) && a.month() === 0 && a.date() === 1) {
    const last = b.subtract(1,'year')
    return { compareStart: iso(a.subtract(1,'year')), compareEnd: iso(full ? last.endOf('month') : last) }
  }
  if (/本周|这周|上周/.test(text)) return { compareStart:iso(a.subtract(7,'day')), compareEnd:iso(b.subtract(7,'day')) }
  if (/季度/.test(text)) {
    const last = b.subtract(3,'month')
    return { compareStart:iso(a.subtract(3,'month')), compareEnd:iso(full && b.month()%3 === 2 ? last.endOf('month') : last) }
  }
  if (a.date() === 1 && (a.isSame(b,'month') || b.date() === b.daysInMonth()) &&
      !/近\d+天|周|今天|昨天/.test(text)) {
    const span = b.startOf('month').diff(a, 'month') + 1
    const last = b.subtract(span,'month')
    return { compareStart:iso(a.subtract(span,'month')), compareEnd:iso(b.date() === b.daysInMonth() ? last.endOf('month') : last) }
  }
  return { compareStart: iso(a.subtract(b.diff(a,'day') + 1,'day')), compareEnd: iso(a.subtract(1,'day')) }
}

export function analysisPlan(text: string, plan: any, prior: any, start: string, end: string, today: string) {
  const rank = text.match(/(?:前(?![一二两三四五六七八九十\d]+[天周月年])|top\s*|最(?:便宜|[高低大小多少贵])的?)([一二两三四五六七八九十\d]+)(?:笔|名|个|项)?/i) ||
    text.match(/([一二两三四五六七八九十\d]+)笔(?:金额)?最[高低大小多少贵]/)
  const entry = /[一二两三四五六七八九十\d]+笔(?:金额)?最|最贵|最便宜|单笔最|哪一?笔|最[大小高低多少]的?(?:[一二两三四五六七八九十\d]+)?笔|前[一二两三四五六七八九十\d]+笔|最大值|最小值/.test(text)
  const growth = /增长最多|增长最快|涨幅|增长率|多花在哪|主要多在|为什么.*(?:多|少)|原因|归因|增加最多/.test(text)
  const months = text.match(/^(?:今年|去年|\d{4}年)?(1[0-2]|0?[1-9])月(?:份)?(?:比|对比)(1[0-2]|0?[1-9])月(?!\d|初|底|末)/)
  const compare = months || growth || /同比|环比|对比|相比|比较|(?<!占)比(?!例|率).*(?:月|年|周|天|多|少)|(?:本月|这个月|今天|本周|今年)(?:和|与)(?:上个?月|昨天|上周|去年)|差了?多少|多花了?多少|少花了?多少/.test(text)
  const average = /月均|每个?月平均|平均每个?月|平均月/.test(text) ? 'monthlyAverage' :
    /日均|每天平均|平均每天|平均每日|平均一天/.test(text) ? 'dailyAverage' :
    /平均|每笔均/.test(text) ? 'average' : ''
  const byCount = /频率|次数|笔数|最频繁|几笔|多少笔/.test(text)
  const share = /占比|占.*(?:百分|比例|多少)/.test(text) || (prior.share && /只看|排除|只统计/.test(text) && !compare && !entry && !average)
  const keep = !entry && !average && !byCount && !share && !compare && !/趋势|按[天日周月季年]|按分类|总额|合计/.test(text)
  const metric = entry ? 'entries' : average || (byCount ? 'count' : (keep && prior.metric) || (share ? 'total' : plan.metric) || 'total')
  if (!['entries','total','average','dailyAverage','monthlyAverage','count'].includes(metric)) return null
  const order = /最小|最低|最少|最便宜|升序|从低到高/.test(text) ? 'asc' : rank || entry ? 'desc' : (keep ? prior.order : undefined) ?? plan.order ?? 'desc'
  if (!['asc','desc'].includes(order)) return null
  const limit = rank ? numberOf(rank[1]) : entry ? 1 : (keep ? prior.limit : undefined) ?? plan.limit ?? (metric === 'entries' ? 10 : undefined)
  if (limit != null && (!Number.isInteger(limit) || limit < 1 || limit > 100)) return null
  let group = /按天|按日|每天|每日|逐日/.test(text) ? 'day' : /按周|每周/.test(text) ? 'week' :
    /按季|每季/.test(text) ? 'quarter' : /按年|每年|逐年/.test(text) ? 'year' :
    /按月|每月|逐月/.test(text) ? 'month' : /按分类|各分类|哪些分类|哪个分类/.test(text) ? 'category' :
    prior.group || plan.group
  if (metric === 'monthlyAverage') group = 'month'
  if (metric === 'dailyAverage') group = 'day'
  if (!['category','day','week','month','quarter','year'].includes(group)) return null
  const explicit = plan.compareStart || plan.compareEnd
  const inherited = keep && prior.compareStart && !/不对比|取消对比|清除筛选/.test(text)
  let comparison: { compareStart?: string, compareEnd?: string } = {}
  if ((compare || explicit || inherited) && !/不对比|取消对比/.test(text)) {
    if (metric === 'entries' || average || !['total','count'].includes(metric)) return null
    group = 'category'
    const now = dayjs(today)
    const recent = recentMonths(text)
    if (months && !/同比|环比|上旬|中旬|下旬/.test(text)) {
      const year = text.startsWith('去年') ? now.year() - 1 : Number(text.match(/^(\d{4})年/)?.[1]) || now.year()
      const a = now.startOf('year').year(year).month(Number(months[1]) - 1)
      const b = a.month(Number(months[2]) - 1)
      start = iso(a)
      end = a.isSame(now,'month') ? today : iso(a.endOf('month'))
      const until = a.isSame(now,'month') ? b.date(Math.min(now.date(),b.daysInMonth())) : b.endOf('month')
      comparison = { compareStart:iso(b), compareEnd:iso(until) }
    } else if (explicit && !/同比|环比/.test(text) && !(growth && recent >= 2) && !/比上个?月|比去年|比上周|比上个?季度|比昨天/.test(text)) {
      start = plan.start
      end = plan.end
      comparison = { compareStart:plan.compareStart, compareEnd:plan.compareEnd }
    } else if (growth && recent >= 2 && !/同比|环比/.test(text)) {
      const first = now.subtract(recent - 1,'month')
      start = iso(now.startOf('month'))
      end = today
      comparison = { compareStart:iso(first.startOf('month')), compareEnd:iso(first) }
    } else if (/同比|去年同期/.test(text)) {
      comparison = priorPeriod(start,end,true,text)
    } else if (/环比|比上上?个?月|比上周|比上个?季度|比昨天|比去年|(?:本月|这个月|本周|今天|今年)(?:和|与)(?:上个?月|上周|昨天|去年)/.test(text)) {
      comparison = priorPeriod(start,end,/去年/.test(text),text)
    } else if (explicit || inherited) {
      const source = explicit ? plan : prior
      comparison = { compareStart: source.compareStart, compareEnd: source.compareEnd }
    } else if (growth || /多花了?多少|少花了?多少/.test(text)) {
      comparison = priorPeriod(start,end,false,text)
    } else return null
    if (!validPeriod(start,end) || !validPeriod(comparison.compareStart!,comparison.compareEnd!) ||
        (comparison.compareStart === start && comparison.compareEnd === end)) return null
  }
  const sort = /增长率|涨幅|增长最快/.test(text) ? 'rate' : /增长最多|增加最多/.test(text) ? 'growth' :
    plan.sort || (keep && prior.sort) || (rank || limit || /排行|排名|最多|最少/.test(text) ? 'value' : 'default')
  if (!['rate','growth','value','default'].includes(sort) || (['rate','growth'].includes(sort) && !comparison.compareStart)) return null
  if (share && (comparison.compareStart || group !== 'category' || !['count','total'].includes(metric))) return null
  return { start, end, ...(share && { share:true }), metric, group, order, limit, sort, ...comparison }
}
