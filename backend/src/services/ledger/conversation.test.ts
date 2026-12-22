import { readClarification, remember } from './conversation'
import type { Plan } from './plan'

test('澄清隔离家庭和用户，重试不能改变原计划或延长有效期',()=>{
  jest.useFakeTimers()
  try {
    const plan:Plan={start:'2026-01-01',end:'2026-12-22',metric:'total',group:'category'}
    const token=remember('A:1',plan,'大额消费','门槛多少？')
    plan.metric='count'
    expect(readClarification('B:1',token)).toBeUndefined()
    expect(readClarification('A:2',token)).toBeUndefined()
    jest.advanceTimersByTime(899999)
    const snapshot=readClarification('A:1',token)!
    expect(snapshot.previous?.metric).toBe('total')
    expect(snapshot.clarification).toEqual({text:'大额消费',question:'门槛多少？'})
    jest.advanceTimersByTime(1)
    expect(readClarification('A:1',token)).toBeUndefined()
  } finally {jest.useRealTimers()}
})
