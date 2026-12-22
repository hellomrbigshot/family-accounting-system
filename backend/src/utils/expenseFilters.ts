import { resolveReference } from '../services/ledger/details'
import { Types } from 'mongoose'
import type { Request } from 'express'

export class InvalidFilter extends Error {}
export const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function filterId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new InvalidFilter('分类、标签或账单无效')
  return new Types.ObjectId(value)
}

function values(input: unknown) {
  const items = Array.isArray(input) ? input : [input]
  if (!items.length || items.length > 100) throw new InvalidFilter('筛选项数量无效')
  return items
}

function money(input: unknown) {
  if (typeof input !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(input) ||
      !Number.isSafeInteger(Math.round(Number(input) * 100))) throw new InvalidFilter('金额筛选无效')
  return Number(input)
}

// 分页与聚合使用相同的白名单，所有分支都在当前家庭范围内取交集。
export function buildExpenseListQuery(userId: string, p: Request['query']) {
  const query: Record<string, unknown> = { userId: new Types.ObjectId(userId) }
  if (p.startDate && p.endDate) {
    const start = new Date(String(p.startDate))
    const end = new Date(String(p.endDate))
    if (!(start <= end)) throw new InvalidFilter('日期范围无效')
    query.date = { $gte: start, $lte: end }
  }
  if (p.entryIds) {
    const ids = values(p.entryIds)
    const token = ids[0]
    const selected = typeof token === 'string' && token.startsWith('ledger-') && ids.length===1
      ? resolveReference(userId,token) : ids
    if (!selected) throw new InvalidFilter('明细范围已失效，请重新查账')
    query._id = { $in:selected.map(filterId) }
  }
  if (p.category) query.category = filterId(p.category)
  else if (p.categories) query.category = { $in: values(p.categories).map(filterId) }
  if (p.excludeCategories) {
    const excluded = values(p.excludeCategories).map(filterId)
    query.category = { ...(p.category ? { $eq: query.category } : query.category as object), $nin: excluded }
  }
  if (p.isExtra !== undefined) {
    if (p.isExtra !== 'true' && p.isExtra !== 'false') throw new InvalidFilter('支出类型无效')
    query.isExtra = p.isExtra === 'true'
  }
  if (p.tags || p.excludeTags) {
    const included = p.tags ? { [p.tagMatch === 'all' ? '$all' : '$in']: values(p.tags).map(filterId) } : {}
    query.tags = { ...included, ...(p.excludeTags && { $nin: values(p.excludeTags).map(filterId) }) }
  }
  const amount: Record<string, number> = {}
  if (p.minAmount !== undefined) amount.$gte = money(p.minAmount)
  if (p.maxAmount !== undefined) amount.$lte = money(p.maxAmount)
  if (amount.$gte > amount.$lte) throw new InvalidFilter('金额下限不能高于上限')
  if (p.amountOperator !== undefined || p.amountValue !== undefined) {
    if (typeof p.amountOperator !== 'string' || !['gt','gte','lt','lte','eq'].includes(p.amountOperator) ||
        Object.keys(amount).length) throw new InvalidFilter('金额筛选无效')
    amount['$' + p.amountOperator] = money(p.amountValue)
  }
  if (Object.keys(amount).length) query.amount = amount
  const and: object[] = []
  if (p.ranges) {
    const ranges = values(p.ranges)
    if (ranges.length > 8 || query.amount) throw new InvalidFilter('金额区间无效')
    and.push({ $or: ranges.map(value => {
      if (typeof value !== 'string' || !/^[[(][\d.]+,[\d.]+[)\]]$/.test(value)) throw new InvalidFilter('金额区间无效')
      const [low, high] = value.slice(1,-1).split(',').map(money)
      if (low > high) throw new InvalidFilter('金额区间无效')
      return { amount: { [value.startsWith('[') ? '$gte' : '$gt']: low, [value.endsWith(']') ? '$lte' : '$lt']: high } }
    }) })
  }
  if (p.description) query.description = { $regex: p.description as string, $options: 'i' }
  if (typeof p.keyword === 'string' && p.keyword) query.description = { $regex: literal(p.keyword), $options:'i' }
  if (p.excludeKeywords) {
    const words = values(p.excludeKeywords)
    if (words.length > 12 || words.some(w => typeof w !== 'string' || !w.trim() || w.length > 80)) throw new InvalidFilter('排除备注无效')
    and.push({ description: { $not: new RegExp(words.map(w => literal(String(w))).join('|'), 'i') } })
  }
  if (and.length) query.$and = and
  return query
}
