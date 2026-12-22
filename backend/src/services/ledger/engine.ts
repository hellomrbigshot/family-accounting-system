import { baseline } from './calendar'
export { baseline } from './calendar'
import dayjs from 'dayjs'
import { Bound, Condition, Group, Plan, check, replace } from './plan'

export type Entry = {id:string,date:string,cents:number,category:string,memo:string,tags:string[],extra:boolean}
const sum=(rows:Entry[])=>rows.reduce((n,r)=>n+r.cents,0)
const cents=(n:number)=>Math.round(n*100)
const operators={gt:'>',gte:'≥',lt:'<',lte:'≤',eq:'='}
function matches(value:number,b:Bound) {
  const n=cents(b.value)
  return {gt:value>n,gte:value>=n,lt:value<n,lte:value<=n,eq:value===n}[b.op]
}
const threshold=(b:Bound)=>operators[b.op]+b.value+' 元'
function describe(c?:Condition):string {
  if(!c) return '全部支出'
  if('all' in c) return '('+c.all.map(describe).join(' 且 ')+')'
  if('any' in c) return '('+c.any.map(describe).join(' 或 ')+')'
  if('not' in c) return '排除 '+describe(c.not)
  if('category' in c) return '分类 '+c.category
  if('memo' in c) return '备注含「'+c.memo+'」'
  if('extra' in c) return c.extra?'额外':'日常'
  if('tag' in c) return '标签 '+c.tag
  if('dates' in c) return c.dates.join(' 至 ')
  if('amount' in c) return '单笔'+threshold(c.amount)
  return c.weekdays.map(d=>'周'+' 一二三四五六日'[d]).join('、')
}
function test(e:Entry,c?:Condition):boolean {
  if(!c) return true
  if('all' in c) return c.all.every(v=>test(e,v))
  if('any' in c) return c.any.some(v=>test(e,v))
  if('not' in c) return !test(e,c.not)
  if('category' in c) return e.category===c.category
  if('memo' in c) return e.memo.toLowerCase().includes(c.memo.toLowerCase())
  if('extra' in c) return e.extra===c.extra
  if('tag' in c) return e.tags.includes(c.tag)
  if('dates' in c) return e.date>=c.dates[0]&&e.date<=c.dates[1]
  if('amount' in c) return matches(e.cents,c.amount)
  return c.weekdays.includes(new Date(e.date).getUTCDay()||7)
}
function key(e:Entry,g?:Group) {
  if(!g) return ''
  if(g==='category') return e.category
  if(g==='week') return dayjs(e.date).subtract((new Date(e.date).getUTCDay()+6)%7,'day').format('YYYY-MM-DD')+' 所在周'
  if(g==='quarter') return e.date.slice(0,4)+' Q'+Math.ceil(Number(e.date.slice(5,7))/3)
  return e.date.slice(0,{day:10,month:7,year:4}[g])
}
function buckets(rows:Entry[],group?:Group) {
  const out=new Map<string,Entry[]>()
  for(const r of rows) {
    const label=key(r,group)
    if(!out.has(label)) out.set(label,[])
    out.get(label)!.push(r)
  }
  return out
}
const units={month:'月',week:'周',day:'日',year:'年',quarter:'季度',category:'分类'}
export function execute(p:Plan,entries:Entry[]) {
  const base=baseline(p)
  const current=entries.filter(e=>e.date>=p.start&&e.date<=p.end)
  const prior=base?entries.filter(e=>e.date>=base[0]&&e.date<=base[1]&&test(e,p.where)):[]
  let selected=current.filter(e=>test(e,p.where))
  const rows:{label:string,note:string,count:number,ids:string[],previous:string[],value:number,before:number,rate:number|null}[]=[]
  const measure=(list:Entry[])=>p.metric==='count'?list.length:p.metric==='average'&&list.length?Math.round(sum(list)/list.length):sum(list)
  const ids=(list:Entry[])=>list.map(r=>r.id)
  function add(label:string,list:Entry[],note='',old:Entry[]=[]) {
    const value=measure(list),before=measure(old)
    rows.push({label,note,count:list.length,ids:ids(list),previous:ids(old),value,before,rate:before?100*(value-before)/before:null})
  }
  const direction=p.order==='asc'?1:-1
  const rank=direction===1?'从低到高':'从高到低'
  let scope='按'+units[p.group]+'汇总，仅列有支出的分组'
  if(p.metric==='entries') {
    const groups=buckets(selected,p.partition)
    const picks=new Set<Entry>()
    for(const label of [...groups.keys()].sort()) {
      for(const sign of p.both?[-1,1]:[direction]) {
        const sorted=groups.get(label)!.sort((a,b)=>sign*(a.cents-b.cents)||b.date.localeCompare(a.date)||b.id.localeCompare(a.id))
        for(const e of sorted.slice(0,p.limit)) {
          picks.add(e)
          add(e.memo||e.category,[e],[p.both?(sign===1?'低榜':'高榜'):label,e.date,e.category].filter(Boolean).join(' · '))
        }
      }
    }
    selected=[...picks]
    scope=(p.partition?'每'+units[p.partition]+'分别':'')+(p.both?'高低两榜分别':rank)+(p.limit?'取前 '+p.limit+' 笔':'')+'，合计仅含入选账单，重复项计一次'
  } else {
    const groups=buckets(selected,p.group), old=buckets(prior,p.group)
    for(const label of [...new Set([...groups.keys(),...old.keys()])].sort()) {
      const list=groups.get(label)||[]
      if(!p.having||matches(sum(list),p.having)) add(label,list,list.length+' 笔',old.get(label))
    }
    if(p.having) {
      selected=rows.flatMap(r=>groups.get(r.label)||[])
      scope+='，组内合计'+threshold(p.having)
    }
    if(p.limit||p.order||p.sort||p.group==='category') {
      const score=(r:typeof rows[number])=>p.sort==='rate'?r.rate:p.sort==='growth'?r.value-r.before:r.value
      rows.sort((a,b)=>{
        const x=score(a),y=score(b)
        return x===null?y===null?0:1:y===null?-1:(x-y)*direction
      })
      if(p.limit) rows.splice(p.limit)
      if(p.limit||p.order||p.sort) scope+='，按'+(p.sort==='rate'?'增长率':p.sort?'增长额':p.metric==='count'?'笔数':p.metric==='average'?'笔均':'金额')+rank+(p.limit?'取前 '+p.limit+' 项，合计含全部匹配项':'')
    }
  }
  check(rows.length<=500,'结果超过 500 行，请缩小范围或指定排名。')
  const other=structuredClone(p)
  if(p.share==='scope') replace(other,'category')
  const denominator=p.share?measure(current.filter(e=>p.share==='all'||test(e,other.where))):0
  const divisor=p.metric==='monthlyAverage'?dayjs(p.end).startOf('month').diff(dayjs(p.start).startOf('month'),'month')+1:
    p.metric==='dailyAverage'?dayjs(p.end).diff(p.start,'day')+1:selected.length
  const total=sum(selected)
  check(Number.isSafeInteger(total)&&Number.isSafeInteger(denominator)&&Number.isSafeInteger(sum(prior)))
  const terms=p.where && 'all' in p.where?p.where.all:[p.where]
  const kind=terms.find(c=>c && 'extra' in c)
  const extra=kind && 'extra' in kind ? kind.extra : undefined
  return {rows,scope,filter:describe(p.where),extra,total,count:selected.length,ids:ids(selected),previous:ids(prior),
    base,before:measure(prior),denominator,mean:divisor?Math.round(total/divisor):null,divisor}
}
