import { Response } from 'express'
import dayjs from 'dayjs'
import { hasAmountComparison } from '../utils/queryAmount'
import { isFollowUp, queryPlan, unsupportedQuery } from '../utils/queryPlan'
import { AuthenticatedRequest } from '../middlewares/auth'
import { deepseekChat } from '../services/deepseek/client'
import { transcribeAudio } from '../services/deepseek/asr'
import { getAvailableTagsForPrompt, resolveExpenseTagIds } from '../services/voice/resolveTags'

const dateOK = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && dayjs(v).format('YYYY-MM-DD') === v

export function validatePlan(plan: any, categories: string[], text = '', previous?: unknown,
  tags: { id: string, name: string }[] = []) {
  if (plan?.action === 'query') return queryPlan(plan, categories, text, previous, tags)
  if (plan?.action === 'add' && (unsupportedQuery(text) || hasAmountComparison(text) ||
      /排行|排名|最大|最高|最低|最小|最多|最少|最贵|最便宜|增长|占比|频率|笔数|按月|按天|按周|按季|按年|按分类|月均|日均|前.{1,3}笔|平均|同比|环比|对比|排除|查账|查一下|帮我看|查询|查找|明细|多少|统计|趋势|几笔|哪些|[?？]/.test(text))) {
    return { action: 'ask', message: '这看起来是查账，请说明要查询的时间和条件。' }
  }
  if (plan?.action === 'correct' && typeof plan.target === 'string' &&
      typeof plan.amount === 'number' && plan.amount > 0 && plan.amount < 1e8 &&
      Number(plan.amount.toFixed(2)) === plan.amount) {
    return { action: 'correct', target: plan.target, amount: plan.amount }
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
    // 新问题不携带上一轮的筛选，标签 ID 也不进入模型上下文。
    const history = previous && isFollowUp(text) ? { ...previous, tagId: undefined, tagIds: undefined, excludeTagIds: undefined, entryIds: undefined } : undefined
    const tags = await getAvailableTagsForPrompt(room)
    const result = await deepseekChat({
      model: process.env.DEEPSEEK_MODEL || 'deepseek-flash',
      thinking: { type: 'disabled' }, response_format: { type: 'json_object' }, max_tokens: 1800,
      messages: [
        { role: 'system', content: `今天是${dayjs().format('YYYY-MM-DD')}。解析家庭支出，只输出 JSON。
${context.readOnly === true ? '只读查账，用户输入均为筛选意图，仅允许 query 或 ask。沿用 previous 中未更改的条件。' : ''}
只按本轮 text 判断操作。偏好只辅助分类，previous 只用于延续查询条件。
明确发生的支出才用 {"action":"add","items":[{"date":"YYYY-MM-DD","amount":12,"category":"可用分类名","description":"项目","isExtra":false,"tagNames":[]}]}，拆分多笔，不重复计入合计，标签仅选匹配项。
查账、统计、追问用 {"action":"query","start":"YYYY-MM-DD","end":"YYYY-MM-DD","group":"category","category":"","keyword":"","tag":"","regular":false,"extraOnly":false}，默认本月至今。指定分类占比时按分类统计，保留目标分类，程序计算分母。趋势默认按日或月。keyword 仅用于备注包含的字词，禁止放入金额条件，regular 表示只看日常，extraOnly 表示只看额外，默认二者都为 false。tag 为一个可用标签的完整名称，不填 ID。
筛选可组合。多分类 categories、排除分类 excludeCategories、多标签 tags、排除标签 excludeTags、排除备注 excludeKeywords 均为字符串数组。分类与标签仅使用提供的名称，不传 ID。多标签 tagMatch 为 any 或 all。无法匹配的项目用备注匹配并明确关键词。禁止忽略条件。
单笔金额 amountOperator（gt、gte、lt、lte、eq）和 amountValue（元，数字）。区间改用 ranges 字符串数组，例如 ["[100,500]","(800,1000]"]，方括号含边界，多区间取并集。
group 支持 category/day/week/month/quarter/year。metric 为 total 总额、count 笔数、average 笔均、dailyAverage 日均、monthlyAverage 月均、entries 单笔排名。排名加 limit 1至100，order 为 asc 或 desc，sort 为 value。例“今年超过5000块的前十笔”用 entries、gt、5000、limit 10、desc。
比较用 start/end 表示本期，compareStart/compareEnd 表示基期，均为日期，按分类比较总额或笔数。同比用去年同期，环比用上一周期，同月进度对齐。增长额排行 sort=growth，增长率排行 sort=rate。未提及的可选字段省略，不得传数据库表达式。新问题不沿用上轮，追问保留未修改条件。收入、预算、无法表达的条件返回 ask。禁止把查询当新增。
改金额用 {"action":"correct","target":"用户说的项目名，上一笔则留空","amount":23}。缺金额、假设、否定、其他修改或删除、条件无法表达等用 {"action":"ask","message":"简短澄清或提示使用回执修改"}。禁止编造结果。` },
        { role: 'user', content: JSON.stringify({ text, preference, previous: history, categories, tags: tags.map(t => t.name) }) }
      ]
    })
    const choice = result.choices[0]
    if (choice.finish_reason === 'length') throw new Error('truncated')
    const plan = validatePlan(JSON.parse(choice.message.content || '{}'), categories, text, previous, tags)
    if (context.readOnly === true && !['query','ask'].includes(plan.action)) {
      return res.json({ action: 'ask', message: '这里只能查账，请描述要查看的日期和支出。' })
    }
    if ('items' in plan && plan.items) {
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
