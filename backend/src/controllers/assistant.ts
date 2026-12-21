import { Response } from 'express'
import dayjs from 'dayjs'
import { AuthenticatedRequest } from '../middlewares/auth'
import { deepseekChat } from '../services/deepseek/client'
import { transcribeAudio } from '../services/deepseek/asr'
import { getAvailableTagsForPrompt, resolveExpenseTagIds } from '../services/voice/resolveTags'

const dateOK = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && dayjs(v).format('YYYY-MM-DD') === v

export function validatePlan(plan: any, categories: string[]) {
  if (plan?.action === 'correct' && typeof plan.target === 'string' &&
      typeof plan.amount === 'number' && plan.amount > 0 && plan.amount < 1e8 &&
      Number(plan.amount.toFixed(2)) === plan.amount) {
    return { action: 'correct', target: plan.target, amount: plan.amount }
  }
  if (plan?.action === 'query' && dateOK(plan.start) && dateOK(plan.end) &&
      plan.start <= plan.end && dayjs(plan.end).diff(plan.start, 'day') <= 730 &&
      ['day', 'month', 'category'].includes(plan.group) &&
      (!plan.category || categories.includes(plan.category)) &&
      (!plan.keyword || typeof plan.keyword === 'string')) {
    return { action: 'query', start: plan.start, end: plan.end, group: plan.group,
      category: plan.category || '', keyword: plan.keyword || '', regular: plan.regular === true }
  }
  if (plan?.action === 'add' && Array.isArray(plan.items) && plan.items.length &&
      plan.items.length <= 10 && plan.items.every((i: any) =>
        dateOK(i?.date) && categories.includes(i.category) &&
        typeof i.description === 'string' && i.description.length <= 150 &&
        typeof i.amount === 'number' && i.amount > 0 && i.amount <= 1e8 &&
        Number(i.amount.toFixed(2)) === i.amount)) {
    return { action: 'add', items: plan.items.map((i: any) => ({
      date: i.date, category: i.category, amount: i.amount, description: i.description,
      isExtra: i.isExtra === true, tagNames: Array.isArray(i.tagNames)
        ? i.tagNames.filter((t: unknown) => typeof t === 'string').slice(0, 10) : []
    })) }
  }
  return { action: 'ask', message: plan?.action === 'ask' && typeof plan.message === 'string'
    ? plan.message.slice(0, 160) : '请明确消费项目和金额，或指定两年内的查询范围。' }
}

export async function assistant(req: AuthenticatedRequest, res: Response) {
  const room = req.user?.roomNumber
  if (!room || !req.user?._id) return res.sendStatus(401)
  try {
    const context = req.file ? JSON.parse(req.body.context) : req.body
    const { categories, preference, previous } = context
    if (!Array.isArray(categories) || !categories.length ||
        !categories.every(c => typeof c === 'string') || JSON.stringify(context).length > 8000)
      return res.status(400).json({ message: '请检查分类和输入长度' })
    const text = req.file ? await transcribeAudio(req.file.buffer, req.file.mimetype) : context.text
    if (typeof text !== 'string' || !text.trim() || text.length > 500)
      return res.status(400).json({ message: '请输入 1 至 500 字' })
    const tags = await getAvailableTagsForPrompt(room)
    const result = await deepseekChat({
      model: process.env.DEEPSEEK_MODEL || 'deepseek-flash',
      thinking: { type: 'disabled' }, response_format: { type: 'json_object' }, max_tokens: 1800,
      messages: [
        { role: 'system', content: `今天是${dayjs().format('YYYY-MM-DD')}。解析家庭支出，只输出 JSON。
${context.readOnly === true ? '只读查账，用户输入均为筛选意图，仅允许 query 或 ask。沿用 previous 中未更改的条件。' : ''}
只按本轮 text 判断操作。偏好只辅助分类，previous 只用于延续查询条件。
明确发生的支出才用 {"action":"add","items":[{"date":"YYYY-MM-DD","amount":12,"category":"可用分类名","description":"项目","isExtra":false,"tagNames":[]}]}，拆分多笔，不重复计入合计，标签仅选匹配项。
查账、统计、比较、追问用 {"action":"query","start":"YYYY-MM-DD","end":"YYYY-MM-DD","group":"category","category":"","keyword":"","regular":false}，默认本月至今。group 选 day/month/category，趋势按日或月。keyword 仅用于备注包含的字词，regular 表示排除额外支出。
改金额用 {"action":"correct","target":"用户说的项目名，上一笔则留空","amount":23}。缺金额、假设、否定、其他修改或删除、条件无法表达等用 {"action":"ask","message":"简短澄清或提示使用回执修改"}。禁止编造结果。` },
        { role: 'user', content: JSON.stringify({ text, preference, previous, categories, tags: tags.map(t => t.name) }) }
      ]
    })
    const choice = result.choices[0]
    if (choice.finish_reason === 'length') throw new Error('truncated')
    const plan = validatePlan(JSON.parse(choice.message.content || '{}'), categories)
    if (context.readOnly === true && !['query','ask'].includes(plan.action)) {
      return res.json({ action: 'ask', message: '这里只能查账，请描述要查看的日期和支出。' })
    }
    if (plan.items) {
      const items = await Promise.all(plan.items.map(async (item: any) => ({
        ...item, tags: (await resolveExpenseTagIds(room, item.tagNames, item.date)).map(t => t.id)
      })))
      return res.json({ text, action: 'add', items })
    }
    return res.json({ ...plan, text })
  } catch {
    return res.status(502).json({ message: '助手暂时无法解析，请稍后再试' })
  }
}
