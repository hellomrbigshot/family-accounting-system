import { validatePlan } from './assistant'

const item = { amount: 23.45, category: '餐饮', description: '面', date: '2026-12-18' }
const parse = (items: unknown[]) => validatePlan({ action: 'add', items }, ['餐饮'])
test('多笔支出不接受模型提供的账单 ID 或用户 ID', () => {
  const result = parse([{ ...item, id: '123', userId: 'other' }, item])
  if (!('items' in result)) throw Error('应返回多笔记账')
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

describe('单笔金额查账', () => {
  const query = { action: 'query', start: '2026-01-01', end: '2026-12-21', group: 'category' }
  const original = '帮我看看今年超过5000块的支出。'
  const threshold = { amountOperator: 'gt', amountValue: 5000 }

  test('模型遗漏或错用包含边界时，以原文的超过为准', () => {
    expect(validatePlan(query, [], original)).toMatchObject({ ...query, ...threshold })
    expect(validatePlan({ ...query, keyword: '5000块' }, [], original)).toMatchObject({ ...threshold, keyword: '' })
    expect(validatePlan({ ...query, keyword: '房租' }, [], '超过5000的房租')).toMatchObject({ ...threshold, keyword: '房租' })
    expect(validatePlan({ ...query, amountOperator: 'gte', amountValue: 500 }, [], original)).toMatchObject(threshold)
  })
  test.each([
    ['今年超过5,000元', 'gt', 5000], ['不超过5000块钱', 'lte', 5000],
    ['至少0.5万', 'gte', 5000], ['今年5000元以上', 'gte', 5000],
    ['今年低于5000.01的消费', 'lt', 5000.01], ['等于0元', 'eq', 0],
    ['今年支出 >= ￥5000', 'gte', 5000]
  ])('%s', (text, amountOperator, amountValue) => {
    expect(validatePlan(query, [], String(text))).toMatchObject({ amountOperator, amountValue })
  })
  test('分组和排除额外的追问保留条件，清除金额和新问题不继承', () => {
    for (const text of ['保持筛选条件，按天看趋势', '只统计日常支出，排除额外支出', '其中餐饮呢']) {
      expect(validatePlan(query, [], text, threshold)).toMatchObject(threshold)
    }
    expect(validatePlan({ ...query, ...threshold }, [], '不限金额', threshold)).not.toHaveProperty('amountOperator')
    expect(validatePlan(query, [], '今年的餐饮花了多少', threshold)).not.toHaveProperty('amountOperator')
  })
  test.each(['单笔超过5000且低于3000', '总额超过5000的分类', '介于8000和5000之间', '超过5000.123元'])(
    '无法表达时澄清：%s', text => expect(validatePlan(query, [], text).action).toBe('ask'))
  test('拒绝模型把查账变成记账，普通消费仍可新增', () => {
    const add = { action: 'add', items: [item] }
    expect(validatePlan(add, ['餐饮'], original).action).toBe('ask')
    expect(validatePlan(add, ['餐饮'], '面23.45元').action).toBe('add')
    expect(validatePlan(add, ['餐饮'], '午餐正好23.45元').action).toBe('add')
  })
  test('拒绝模型提供的非法金额或操作符', () => {
    expect(validatePlan({ ...query, amountOperator: 'gt', amountValue: -1 }, []).action).toBe('ask')
    expect(validatePlan({ ...query, amountOperator: 'bad', amountValue: 100 }, []).action).toBe('ask')
  })
})

test.each(['餐饮至少23.45元','餐饮≤23.45元','餐饮低于23.45元','查找餐饮23.45元'])('查询不能按消费新增 %s', text => {
  expect(validatePlan({action:'add',items:[item]},['餐饮'],text).action).toBe('ask')
})
