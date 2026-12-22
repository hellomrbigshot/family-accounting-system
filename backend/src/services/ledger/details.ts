import { randomUUID } from 'node:crypto'

// 小集合可直接通过现有明细 URL 传递。大集合以短期引用保存，过期或跨家庭必须失败。
const snapshots=new Map<string,{owner:string,ids:string[],until:number}>()
let size=0
export function reference(owner:string,ids:string[]) {
  if(ids.length>0 && ids.length<=20) return ids
  const token='ledger-'+randomUUID()
  const now=Date.now()
  for(const [key,value] of snapshots) {
    if(value.until>now && snapshots.size<3000 && size+ids.length<=500000) break
    size-=value.ids.length
    snapshots.delete(key)
  }
  size+=ids.length
  snapshots.set(token,{owner,ids,until:now+15*60*1000})
  return [token]
}
export function resolveReference(owner:string,token:string) {
  const value=snapshots.get(token)
  if(value?.owner===owner&&value.until>Date.now()) return value.ids
}
