import { Request, Response } from 'express'
import { Types } from 'mongoose'
import { Expense } from '../models/expense'
import { createExpense } from './expense'

const user = { _id: String(new Types.ObjectId()), roomNumber: '1001' }
const body = { category: new Types.ObjectId(), date: '2026-05-01', amount: 28, clientRequestId: 'a'.repeat(32) }
async function create(data = body) {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }
  await createExpense({ user, body: data } as unknown as Request, res as unknown as Response)
  return res
}
afterEach(() => jest.restoreAllMocks())

test('只有提供请求编号的支出受家庭内唯一约束', () => {
  expect(Expense.schema.indexes()).toContainEqual([
    { userId: 1, clientRequestId: 1 },
    expect.objectContaining({ unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } })
  ])
})
test('并发保存冲突只返回当前家庭原记录，改动金额则拒绝', async () => {
  jest.spyOn(Expense, 'init').mockResolvedValue(new Expense())
  jest.spyOn(Expense.prototype, 'save').mockRejectedValue({ code: 11000 })
  const saved = new Expense({ ...body, userId: user._id })
  const find = jest.spyOn(Expense, 'findOne').mockResolvedValue(saved)
  expect((await create()).json).toHaveBeenCalledWith(expect.objectContaining({
    expense: expect.objectContaining({ id: saved._id, amount: 28 })
  }))
  expect(find).toHaveBeenCalledWith({ userId: saved.userId, clientRequestId: body.clientRequestId })
  expect((await create({ ...body, amount: 29 })).status).toHaveBeenCalledWith(409)
})
test('无效请求编号不能写入', async () => {
  expect((await create({ ...body, clientRequestId: '' })).status).toHaveBeenCalledWith(400)
})
