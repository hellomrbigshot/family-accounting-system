import { Request, Response } from 'express';
import { Category } from '../models/category';
import { Tag } from '../models/tag';
import { Expense } from '../models/expense';
import { Types } from 'mongoose';
import { validateExpenseTags } from '../utils/tag';

interface AuthenticatedRequest extends Request {
  user?: {
    _id: string;
    roomNumber: string;
  };
}

export const createExpense = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { date, category, amount, description, tags, isExtra } = req.body;

    if (!req.user?._id || !req.user?.roomNumber) {
      return res.status(401).json({ message: '未授权访问' });
    }

    const { clientRequestId } = req.body
    if (clientRequestId !== undefined) {
      if (typeof clientRequestId !== 'string' || !/^[a-zA-Z0-9_-]{16,64}$/.test(clientRequestId)) {
        return res.status(400).json({ message: '请求编号无效' })
      }
      // 首次部署时等待唯一索引建成，避免并发重试重复写入。
      await Expense.init()
    }
    const validatedTags = await validateExpenseTags({
      tagIds: tags || [],
      date,
      roomNumber: req.user.roomNumber
    });
    if (validatedTags.error) {
      return res.status(400).json({ message: validatedTags.error });
    }

    const expense = new Expense({
      clientRequestId,
      userId: new Types.ObjectId(req.user._id),
      date,
      category,
      amount,
      description,
      tags: validatedTags.tags,
      isExtra: isExtra || false
    });

    try {
      await expense.save()
    } catch (error) {
      if (!clientRequestId || (error as { code?: number }).code !== 11000) throw error
      const saved = await Expense.findOne({ userId: expense.userId, clientRequestId })
      if (!saved) throw error
      if (saved.amount !== expense.amount || +saved.date !== +expense.date ||
          String(saved.category) !== String(expense.category) || saved.description !== expense.description ||
          saved.isExtra !== expense.isExtra || String(saved.tags) !== String(expense.tags)) {
        return res.status(409).json({ message: '该请求已记入，内容不同，请核对账本' })
      }
      return res.json({ message: '支出已记入', expense: formatExpense(saved) })
    }

    res.status(201).json({ message: '支出记录创建成功', expense: formatExpense(expense) })
  } catch (error) {
    console.error('创建支出记录失败:', error);
    if (error instanceof Error) {
      res.status(500).json({
        message: '支出记录创建失败',
        error: error.message
      });
    } else {
      res.status(500).json({ message: '支出记录创建失败' });
    }
  }
};

const formatExpense = (expense: {
  _id: unknown;
  date: Date;
  category: unknown;
  amount: number;
  description?: string;
  tags: unknown[];
  isExtra?: boolean;
  createdAt: Date;
}) => ({
  id: expense._id,
  date: expense.date,
  category: expense.category,
  amount: expense.amount,
  description: expense.description,
  tags: expense.tags,
  isExtra: expense.isExtra,
  createdAt: expense.createdAt
});

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

class InvalidFilter extends Error {}
function filterId(value: unknown) {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new InvalidFilter()
  return new Types.ObjectId(value)
}

const buildExpenseListQuery = (
  userId: string,
  queryParams: AuthenticatedRequest['query']
) => {
  const {
    startDate,
    endDate,
    category,
    categories,
    isExtra,
    tags,
    minAmount,
    maxAmount,
    amountOperator,
    amountValue,
    description
  } = queryParams;

  const query: Record<string, unknown> = { userId: new Types.ObjectId(userId) };

  if (startDate && endDate) {
    query.date = {
      $gte: new Date(startDate as string),
      $lte: new Date(endDate as string)
    };
  }

  if (category) {
    query.category = filterId(category);
  } else if (categories) {
    const categoryArray = Array.isArray(categories) ? categories : [categories];
    query.category = { $in: categoryArray.map(filterId) };
  }

  if (isExtra !== undefined) {
    query.isExtra = isExtra === 'true';
  }

  if (tags) {
    const tagArray = Array.isArray(tags) ? tags : [tags];
    query.tags = { $in: tagArray.map(filterId) };
  }

  if (minAmount !== undefined || maxAmount !== undefined) {
    const amount: Record<string, number> = {};
    if (minAmount !== undefined) {
      amount.$gte = parseFloat(minAmount as string);
    }
    if (maxAmount !== undefined) {
      amount.$lte = parseFloat(maxAmount as string);
    }
    query.amount = amount;
  }

  if (amountOperator && amountValue !== undefined) {
    const value = parseFloat(amountValue as string);
    switch (amountOperator) {
      case 'gt':
        query.amount = { $gt: value };
        break;
      case 'lt':
        query.amount = { $lt: value };
        break;
      case 'eq':
        query.amount = value;
        break;
      case 'gte':
        query.amount = { $gte: value };
        break;
      case 'lte':
        query.amount = { $lte: value };
        break;
    }
  }

  if (description) {
    query.description = { $regex: description as string, $options: 'i' };
  }

  if (typeof queryParams.keyword === 'string' && queryParams.keyword) {
    query.description = { $regex: literal(queryParams.keyword), $options: 'i' };
  }
  return query;
};

export const getExpenses = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { page: pageRaw, pageSize: pageSizeRaw } = req.query;

    if (!req.user?._id) {
      return res.status(401).json({ message: '未授权访问' });
    }

    const query = buildExpenseListQuery(req.user._id, req.query);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
    if (search) {
      if (/额外|extra/i.test(search)) {
        query.$and = [{ isExtra: true }]
      } else {
        const name = { $regex: literal(search), $options: 'i' }
        const roomNumber = req.user.roomNumber
        const [categories, tags] = await Promise.all([
          Category.distinct('_id', { name, type: 'expense', $or: [{ isSystem: true }, { roomNumber }] }),
          Tag.distinct('_id', { name, roomNumber })
        ])
        query.$or = [
          { description: name },
          { category: { $in: categories } },
          { tags: { $in: tags } },
          { $expr: { $gte: [{ $indexOfBytes: [{ $toString: '$amount' }, { $literal: search }] }, 0] } }
        ]
      }
    }
    const usePagination = pageRaw !== undefined || pageSizeRaw !== undefined;

    if (!usePagination) {
      const expenses = await Expense.find(query)
        .sort({ date: -1, updatedAt: -1, _id: -1 })
        .exec();

      return res.json(expenses.map(formatExpense));
    }

    const page = Math.max(1, parseInt(String(pageRaw ?? '1'), 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(String(pageSizeRaw ?? '20'), 10) || 20)
    );
    const skip = (page - 1) * pageSize;

    const [total, aggregateResult, expenses] = await Promise.all([
      Expense.countDocuments(query),
      Expense.aggregate([
        { $match: query },
        { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
      ]),
      Expense.find(query)
        .sort({ date: -1, updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(pageSize)
        .exec()
    ]);

    const totalAmount = aggregateResult[0]?.totalAmount ?? 0;

    res.json({
      list: expenses.map(formatExpense),
      pagination: {
        page,
        pageSize,
        total,
        hasMore: skip + expenses.length < total
      },
      summary: {
        count: total,
        totalAmount
      }
    });
  } catch (error) {
    if (error instanceof InvalidFilter) return res.status(400).json({ message: '分类或标签无效' })
    console.error('获取支出记录失败:', error);
    if (error instanceof Error) {
      res.status(500).json({
        message: '获取支出记录失败',
        error: error.message
      });
    } else {
      res.status(500).json({ message: '获取支出记录失败' });
    }
  }
};

export const getExpenseStats = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    if (!req.user?._id) {
      return res.status(401).json({ message: '未授权访问' });
    }

    const group = req.query.group
    if (group !== undefined && group !== 'category' && group !== 'day' && group !== 'month') {
      return res.status(400).json({ message: '分组方式无效' })
    }
    const query = buildExpenseListQuery(req.user._id, {
      startDate, endDate, category: req.query.category, categories: req.query.categories, tags: req.query.tags,
      keyword: req.query.keyword, isExtra: req.query.isExtra
    })
    if (group) {
      const key = group === 'category' ? '$category' : {
        $dateToString: { format: group === 'month' ? '%Y-%m' : '%Y-%m-%d', date: '$date' }
      }
      const rows = await Expense.aggregate([
        { $match: query },
        { $group: {
          _id: key, count: { $sum: 1 },
          cents: { $sum: { $round: [{ $multiply: ['$amount', 100] }, 0] } }
        } },
        { $sort: { _id: 1 } }
      ])
      return res.json({ rows })
    }

    // 按类别统计
    const categoryStats = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' }
        }
      }
    ]);

    // 按日期统计
    const dateStats = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$date'
            }
          },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      categoryStats,
      dateStats
    });
  } catch (error) {
    if (error instanceof InvalidFilter) return res.status(400).json({ message: '分类或标签无效' })
    console.error('获取统计数据失败:', error);
    if (error instanceof Error) {
      res.status(500).json({
        message: '获取统计数据失败',
        error: error.message
      });
    } else {
      res.status(500).json({ message: '获取统计数据失败' });
    }
  }
};

export const deleteExpense = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.user?._id) {
      return res.status(401).json({ message: '未授权访问' });
    }

    const expense = await Expense.findOneAndDelete({
      _id: id,
      userId: new Types.ObjectId(req.user._id)
    });

    if (!expense) {
      return res.status(404).json({ message: '支出记录不存在' });
    }

    res.json({ message: '支出记录删除成功' });
  } catch (error) {
    console.error('删除支出记录失败:', error);
    if (error instanceof Error) {
      res.status(500).json({
        message: '删除支出记录失败',
        error: error.message
      });
    } else {
      res.status(500).json({ message: '删除支出记录失败' });
    }
  }
};

export const updateExpense = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { date, category, amount, description, tags, isExtra } = req.body;

    if (!req.user?._id || !req.user?.roomNumber) {
      return res.status(401).json({ message: '未授权访问' });
    }

    const existingExpense = await Expense.findOne({
      _id: id,
      userId: new Types.ObjectId(req.user._id)
    });

    if (!existingExpense) {
      return res.status(404).json({ message: '支出记录不存在' });
    }

    const validatedTags = await validateExpenseTags({
      tagIds: tags || [],
      date,
      roomNumber: req.user.roomNumber,
      existingTagIds: existingExpense.tags.map(tag => tag.toString())
    });
    if (validatedTags.error) {
      return res.status(400).json({ message: validatedTags.error });
    }

    const expense = await Expense.findOneAndUpdate(
      {
        _id: id,
        userId: new Types.ObjectId(req.user._id)
      },
      {
        date,
        category,
        amount,
        description,
        tags: validatedTags.tags,
        isExtra: isExtra || false
      },
      { new: true }
    );

    if (!expense) {
      return res.status(404).json({ message: '支出记录不存在' });
    }

    // 格式化返回数据
    const formattedExpense = {
      id: expense._id,
      date: expense.date,
      category: expense.category,
      amount: expense.amount,
      description: expense.description,
      tags: expense.tags,
      isExtra: expense.isExtra,
      createdAt: expense.createdAt
    };

    res.json({
      message: '支出记录更新成功',
      expense: formattedExpense
    });
  } catch (error) {
    console.error('更新支出记录失败:', error);
    if (error instanceof Error) {
      res.status(500).json({
        message: '更新支出记录失败',
        error: error.message
      });
    } else {
      res.status(500).json({ message: '更新支出记录失败' });
    }
  }
};
