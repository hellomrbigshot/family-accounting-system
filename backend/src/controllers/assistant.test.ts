import { validateWrite } from './assistant'

const item = { amount: 23.45, category: '餐饮', description: '面', date: '2026-12-18' }
const parse = (items: unknown[]) => validateWrite({ action: 'add', items }, ['餐饮'])
test('多笔支出不接受模型提供的账单 ID 或用户 ID', () => {
  const result = parse([{ ...item, id: '123', userId: 'other' }, item])
  if (!('items' in result)) throw Error('应返回多笔记账')
  expect(result.items).toHaveLength(2)
  expect(result.items[0]).not.toHaveProperty('id')
  expect(result.items[0]).not.toHaveProperty('userId')
})
test.each([{ amount: -1 }, { amount: 0.001 }, { category: '外部' }, { date: '2026-02-30' }])(
  '有无效项时整批澄清 %p', patch => expect(parse([item, { ...item, ...patch }]).action).toBe('ask'))
test('纠错只返回目标和金额，错误金额需要澄清', () => {
  const correction = { action: 'correct', target: '打车', amount: 16 }
  expect(validateWrite({ ...correction, id: 'other' }, [])).toEqual(correction)
  expect(validateWrite({ ...correction, amount: -16 }, []).action).toBe('ask')
})

test.each(['面23.45元','午餐正好23.45元','周一午饭23.45元','余额宝支付面23.45元'])('普通消费仍可新增 %s', text => {
  expect(validateWrite({action:'add',items:[item]},['餐饮'],text).action).toBe('add')
})

test.each([
  '今年超过5000块的支出','今年收入','剩余预算','本月中位数','每月各分类','周末花销','周一支出','周一超过23.45元','周一午饭花了多少','单笔增长',
  '餐饮至少23.45元','餐饮≤23.45元','餐饮低于23.45元','查找餐饮23.45元'
])('查询不能按消费新增 %s', text => {
  expect(validateWrite({action:'add',items:[item]},['餐饮'],text).action).toBe('ask')
})
