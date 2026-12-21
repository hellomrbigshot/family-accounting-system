import { validatePlan } from './assistant'

const item = { amount: 23.45, category: '餐饮', description: '面', date: '2026-12-18' }
const parse = (items: unknown[]) => validatePlan({ action: 'add', items }, ['餐饮'])
test('多笔支出不接受模型提供的账单 ID 或用户 ID', () => {
  const result = parse([{ ...item, id: '123', userId: 'other' }, item])
  expect(result.items).toHaveLength(2)
  expect(result.items[0]).not.toHaveProperty('id')
  expect(result.items[0]).not.toHaveProperty('userId')
})
test.each([{ amount: -1 }, { amount: 0.001 }, { category: '外部' }, { date: '2026-02-30' }])(
  '有无效项时整批澄清 %p', patch => expect(parse([item, { ...item, ...patch }]).action).toBe('ask'))
test('查询只接受限定日期、分组和分类', () => {
  const q = { action: 'query', group: 'month', start: '2026-01-01', end: '2026-12-01' }
  expect(validatePlan(q, []).action).toBe('query')
  for (const patch of [{ start: '2020-01-01' }, { group: 'other' }, { category: '不可用' }, { action: 'delete' }])
    expect(validatePlan({ ...q, ...patch }, []).action).toBe('ask')
})

test('纠错只返回目标和金额，错误金额需要澄清', () => {
  const correction = { action: 'correct', target: '打车', amount: 16 }
  expect(validatePlan({ ...correction, id: 'other' }, [])).toEqual(correction)
  expect(validatePlan({ ...correction, amount: -16 }, []).action).toBe('ask')
})
