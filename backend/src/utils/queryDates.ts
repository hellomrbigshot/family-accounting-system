import dayjs from 'dayjs'

export const validDate = (value: unknown): value is string => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).format('YYYY-MM-DD') === value

export function validPeriod(start: string, end: string) {
  return validDate(start) && validDate(end) && start <= end && dayjs(end).diff(start, 'day') <= 730
}

const invalid = {start:'',end:''}
const iso = (date:dayjs.Dayjs) => date.format('YYYY-MM-DD')

// undefined 表示需要模型提供起止时间。明确的无效日期不可回退为默认月份。
export function period(text: string, today: string) {
  const now = dayjs(today)
  const dates = (start: dayjs.Dayjs, end = now) => ({start:iso(start),end:iso(end)})
  const months = text.includes('近半年') ? 6 : Number(text.match(/(?:最近|过去|近)(\d+)个?月/)?.[1])
  if (months > 0) return dates(now.subtract(months - 1,'month').startOf('month'))
  const recent = text.match(/(?:最近|过去|近)(\d+)天/)
  if (recent) return Number(recent[1]) > 0 ? dates(now.subtract(Number(recent[1]) - 1, 'day')) : invalid
  if (/近0个?月|过去0个?月/.test(text)) return invalid

  const yearOf = (value:string) => value === '去年' ? now.year()-1 : parseInt(value) || now.year()
  const exact = [...text.matchAll(/(?:(今年|去年|\d{4}年))?(\d{1,2})月(\d{1,2})[日号]|(\d{4}-\d\d-\d\d)/g)]
  if (exact.length) {
    const days = exact.map(([,y,m,d,isoDate]) => isoDate || [yearOf(y),m.padStart(2,'0'),d.padStart(2,'0')].join('-'))
    if (!days.every(validDate)) return invalid
    if (days.length === 2 && /到|至|~/.test(text)) return {start:days[0],end:days[1]}
    if (days.length !== 1 || /[日号](?:到|至|~)\d/.test(text)) return
    return {start:days[0],end:days[0]}
  }

  const named = [...text.matchAll(/(?:(今年|去年|\d{4}年))?(\d+)月份?(?!\d|初|底|末|上旬|中旬|下旬)/g)]
  if (named.length) {
    if (named.some(m=>Number(m[2])<1 || Number(m[2])>12)) return invalid
    const first = now.startOf('year').year(yearOf(named[0][1])).month(Number(named[0][2])-1)
    const until = (d:dayjs.Dayjs) => d.isSame(now,'month') ? now : d.endOf('month')
    if (named.length === 1) return dates(first,until(first))
    if (named.length === 2 && /月(?:份)?(?:至|到|~|-)/.test(text)) {
      const last = first.year(yearOf(named[1][1] || named[0][1])).month(Number(named[1][2])-1)
      return dates(first,until(last))
    }
    if (/比/.test(text)) return dates(first,until(first))
    return
  }
  const part = text.match(/(今年|去年|\d{4}年)?(?:第([1-4])季度|([上下])半年)/)
  if (part) {
    const span = part[2] ? 3 : 6
    const month = part[2] ? (Number(part[2])-1)*span : part[3]==='上' ? 0 : 6
    const first = now.startOf('year').year(yearOf(part[1])).month(month)
    const last = first.add(span,'month').subtract(1,'day')
    return dates(first,first.isAfter(now) || last.isBefore(now) ? last : now)
  }
  if (/本季度|这个季度|上季度|上个季度/.test(text)) {
    const first = now.startOf('month').subtract(now.month() % 3, 'month')
    return /上个?季度/.test(text) && !/本季度|这个季度/.test(text) ? dates(first.subtract(3,'month'), first.subtract(1,'day')) : dates(first)
  }
  if (/本周|这周|上周/.test(text)) {
    const monday = now.subtract((now.day() + 6) % 7, 'day')
    return /上周/.test(text) && !/本周|这周/.test(text) ? dates(monday.subtract(7, 'day'), monday.subtract(1, 'day')) : dates(monday)
  }
  if (/第[一二三四1-4]季度|月初|月底|月末|上旬|下旬|中旬|星期|上半年|下半年|\d+[月日号]/.test(text)) return
  if (/今天|今日/.test(text)) return dates(now)
  if (/昨天|昨日/.test(text)) return dates(now.subtract(1,'day'),now.subtract(1,'day'))
  if (/本月|这个月|当月/.test(text)) return dates(now.startOf('month'))
  if (/上上月/.test(text) && !/上个?月比上上月/.test(text)) return dates(now.subtract(2,'month').startOf('month'),now.subtract(2,'month').endOf('month'))
  if (/上个?月/.test(text)) return dates(now.subtract(1, 'month').startOf('month'), now.subtract(1, 'month').endOf('month'))
  const year = text.match(/(\d{4})年/)
  if (year) {
    const first = now.startOf('year').year(Number(year[1]))
    return dates(first,first.isSame(now,'year') ? now : first.endOf('year'))
  }
  if (/今年|本年/.test(text)) return dates(now.startOf('year'))
  if (/去年/.test(text)) return dates(now.subtract(1, 'year').startOf('year'), now.subtract(1, 'year').endOf('year'))
}
