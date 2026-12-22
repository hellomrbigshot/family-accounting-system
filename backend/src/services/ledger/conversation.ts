import { randomUUID } from 'node:crypto'
import type { Plan } from './plan'

type Pending = {
  owner:string
  expires:number
  previous?:Plan
  clarification:{text:string,question:string}
}

// 只保存一个待补充问题。重试读取原快照，不延长有效期。
const pending = new Map<string,Pending>()

export function remember(owner:string,previous:Plan|undefined,text:string,question:string) {
  const now=Date.now()
  for (const [id,entry] of pending) {
    if (entry.expires>now && pending.size<1000) break
    pending.delete(id)
  }
  const token=randomUUID()
  pending.set(token,{owner,expires:now+900_000,previous:structuredClone(previous),clarification:{text,question}})
  return token
}

export function readClarification(owner:string,token:unknown) {
  if (typeof token!=='string') return
  const entry=pending.get(token)
  if (entry && entry.owner===owner && entry.expires>Date.now()) return structuredClone(entry)
}
