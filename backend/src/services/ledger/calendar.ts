import dayjs from 'dayjs'
import type { Plan } from './plan'

const iso=(d:dayjs.Dayjs)=>d.format('YYYY-MM-DD')
export function baseline(p:Plan, monthly=false) {
  if(!p.compare) return
  if(Array.isArray(p.compare)) return p.compare
  const a=dayjs(p.start), b=dayjs(p.end)
  if(p.compare==='year') return [iso(a.subtract(1,'year')),iso(b.subtract(1,'year'))]
  // 月初也可能是周一。连续七天默认与前七天比，明确的月度同期由编译器指定。
  if(a.date()===1 && (monthly || b.diff(a,'day')!==6)) {
    const start=a.subtract(b.diff(a,'month')+1,'month')
    const end=a.subtract(1,'day')
    return [iso(start),iso(b.endOf('month').date()===b.date()?end:end.date(Math.min(end.date(),b.date())))]
  }
  return [iso(a.subtract(b.diff(a,'day')+1,'day')),iso(a.subtract(1,'day'))]
}
