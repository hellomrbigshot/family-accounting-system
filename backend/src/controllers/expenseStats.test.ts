import { Request, Response } from 'express'
import { Types } from 'mongoose'
import { Expense } from '../models/expense'
import { getExpenseStats } from './expense'

jest.mock('../models/expense', () => ({ Expense: { aggregate: jest.fn() } }))
const aggregate = Expense.aggregate as jest.Mock
const user = { _id: new Types.ObjectId().toString(), roomNumber: '1001' }
const category = new Types.ObjectId()
async function run(query: Record<string,string | string[] | undefined>) {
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

test.each(['gt','gte','lt','lte','eq'])('先按单笔金额 %s 过滤，再分组', async amountOperator => {
  await run({ group: 'category', amountOperator, amountValue: '5000', isExtra: 'false' })
  const [match, collect] = aggregate.mock.calls[0][0]
  expect(match.$match).toMatchObject({ amount: { ['$' + amountOperator]: 5000 }, isExtra: false })
  expect(collect.$group._id).toBe('$category')
})
test.each([
  { amountOperator: 'gt' }, { amountValue: '5' }, { amountOperator: 'gt', amountValue: '5abc' },
  { amountOperator: 'gt', amountValue: ['3','5'] }, { amountOperator: 'bad', amountValue: '5000' }
])('不接受无效金额条件 %p', async params => {
  expect((await run(params)).status).toHaveBeenCalledWith(400)
  expect(aggregate).not.toHaveBeenCalled()
})

test('仅额外支出与标签、金额、备注同时生效', async () => {
  const tag = new Types.ObjectId()
  await run({ group:'day', category:String(category), tags:String(tag), isExtra:'true',
    amountOperator:'gt', amountValue:'5000', keyword:'机票' })
  expect(aggregate.mock.calls[0][0][0].$match).toMatchObject({
    category, tags:{ $in:[tag] }, isExtra:true, amount:{ $gt:5000 }, description:{ $regex:'机票' }
  })
})

test('单笔排名在家庭、复合条件及金额区间内排序后截取', async () => {
  const other = new Types.ObjectId()
  await run({group:'entry', categories:[String(category)], excludeCategories:String(other),
    tags:[String(category),String(other)],tagMatch:'all',ranges:['(100,200]','[500,800]'],order:'asc',limit:'3'})
  const [match,sort,limit] = aggregate.mock.calls[0][0]
  expect(match.$match).toMatchObject({
    userId:new Types.ObjectId(user._id), category:{$in:[category],$nin:[other]},tags:{$all:[category,other]},
    $and:[{$or:[{amount:{$gt:100,$lte:200}},{amount:{$gte:500,$lte:800}}]}]
  })
  expect(sort).toEqual({$sort:{amount:1,date:-1,_id:-1}})
  expect(limit).toEqual({$limit:3})
})
test.each([{limit:'101'},{order:'bad'},{ranges:'[300,5]'},{ranges:'[0,2]',minAmount:'2'}])('拒绝无效排行或区间 %j', async params => {
  expect((await run({group:'entry',...params})).status).toHaveBeenCalledWith(400)
  expect(aggregate).not.toHaveBeenCalled()
})
