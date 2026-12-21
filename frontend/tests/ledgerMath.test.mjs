import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compute, periodBounds, change } from '../src/utils/ledgerMath.ts'

const q = { start:'2026-01-01',end:'2026-03-02',group:'category' }
const b = (_id,cents,count=1) => ({_id,cents,count})
test('日均和月均包含零消费周期，笔均按总笔数加权', () => {
  const input = [b('a',10000,4),b('b',20000)]
  assert.equal(compute({...q,metric:'dailyAverage'},input).divisor,61)
  assert.equal(compute({...q,metric:'monthlyAverage'},input).mean,10000)
  assert.equal(compute({...q,metric:'average'},input).mean,6000)
  assert.equal(compute({...q,metric:'average'},[]).mean,0)
})
test('跨年周按周一开始，首尾下钻不越过查询边界', () => {
  const week = {...q, group:'week',start:'2025-12-30',end:'2026-01-06'}
  const out = compute(week,[b('2025-12-31',123),b('2026-01-01',234),b('2026-01-05',456)])
  assert.deepEqual(out.rows.map(x=>x.cents),[357,456])
  assert.deepEqual(periodBounds(out.rows[0]._id,week),{start:week.start,end:'2026-01-04'})
  assert.deepEqual(periodBounds(out.rows[1]._id,week),{start:'2026-01-05',end:week.end})
})
test('按季合并月份，不跨年，季度明细保留筛选日期', () => {
  const quarter = {...q, group:'quarter',start:'2025-11-20'}
  const out = compute(quarter,[b('2025-12',123),b('2026-01',234),b('2026-03',456)])
  assert.deepEqual(out.rows.map(x=>x.cents),[123,690])
  assert.deepEqual(periodBounds(out.rows[1]._id,quarter),{start:'2026-01-01',end:q.end})
})
test('对比保留新增和消失的分类，增量之和等于总差额', () => {
  const out = compute({...q,compareStart:'2025-01-01'},[b('新',500),b('共同',1000)],[b('旧',400),b('共同',200)])
  assert.equal(out.delta,900)
  assert.equal(out.rate,150)
  assert.equal(out.rows.reduce((s,r)=>s+r.delta,0),out.delta)
  assert.deepEqual(out.rows.map(x=>x.delta),[800,500,-400])
  assert.equal(out.rows[1].rate,null)
  assert.equal(out.rows[2].rate,-100)
  assert.equal(change(0,0).rate,null)
})
test('笔数排名只截取展示行，保留所有匹配支出总额', () => {
  const out=compute({...q,metric:'count',limit:1},[b('a',2000),b('b',100,2)])
  assert.equal(out.rows[0]._id,'b')
  assert.equal(out.rows.length,1)
  assert.equal(out.total,2100)
  assert.equal(out.count,3)
})
test('增长率与增长额排序独立，零基期不参与百分比排名优先级', () => {
  const current = [b('a',2000),b('b',400),b('c',3000)]
  const before = [b('a',1500),b('b',100)]
  const top = sort=>compute({...q,compareStart:'2025-01-01',sort,limit:1},current,before).rows[0]._id
  assert.equal(top('rate'),'b')
  assert.equal(top('growth'),'c')
})
