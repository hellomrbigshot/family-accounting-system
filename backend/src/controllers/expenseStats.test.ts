import { Request, Response } from 'express'
import { Types } from 'mongoose'
import { Expense } from '../models/expense'
import { getExpenseStats } from './expense'

jest.mock('../models/expense', () => ({ Expense: { aggregate: jest.fn() } }))
const aggregate = Expense.aggregate as jest.Mock
const user = { _id: new Types.ObjectId().toString(), roomNumber: '1001' }
const category = new Types.ObjectId()
async function run(query: Record<string,string | string[]>) {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
  await getExpenseStats({ user, query } as unknown as Request, res as unknown as Response)
  return res
}
beforeEach(() => { aggregate.mockReset().mockResolvedValue([]) })
test.each(['category','month','day'])('分组 %s 限定家庭、分类、日期和备注字面量', async group => {
  const res = await run({group, startDate:'2026-01-01', endDate:'2026-02-28', category:category.toString(),
    isExtra:'false', keyword:'(a).*'})
  expect(aggregate).toHaveBeenCalledTimes(1)
  const [match, collect] = aggregate.mock.calls[0][0]
  expect(match.$match).toEqual({
    userId:new Types.ObjectId(user._id), category, isExtra:false,
    date:{ $gte:new Date('2026-01-01'), $lte:new Date('2026-02-28') },
    description:{ $regex:'\\(a\\)\\.\\*', $options:'i' }
  })
  expect(collect.$group._id).toEqual(group === 'category' ? '$category' :
    { $dateToString:{date:'$date', format:group === 'day' ? '%Y-%m-%d' : '%Y-%m'} })
  expect(res.json).toHaveBeenCalledWith({rows:[]})
})
test('拒绝未知分组',async () => {
  expect((await run({group:'unknown'})).status).toHaveBeenCalledWith(400)
  expect(aggregate).not.toHaveBeenCalled()
})
test('日历继续返回原有两组数据',async () => {
  expect((await run({})).json).toHaveBeenCalledWith({dateStats:[],categoryStats:[]})
})

test('多分类聚合和列表共用 ObjectId 条件', async () => {
  const ids = [category, new Types.ObjectId()]
  await run({ group: 'day', categories: ids.map(String) })
  expect(aggregate.mock.calls[0][0][0].$match.category).toEqual({ $in: ids })
})
test('拒绝混入无效分类的数组', async () => {
  const res = await run({ categories: [String(category), 'invalid'] })
  expect(res.status).toHaveBeenCalledWith(400)
  expect(aggregate).not.toHaveBeenCalled()
})
