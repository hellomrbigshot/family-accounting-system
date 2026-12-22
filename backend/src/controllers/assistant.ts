import { readClarification, remember } from '../services/ledger/conversation'
import { Response } from 'express'
import { validDate } from '../utils/queryDates'
import { blocksExpense, normalizeQuestion, queryIntent, unsupportedSubject } from '../utils/queryLanguage'
import { hasAmountComparison } from '../utils/queryAmount'
import { AuthenticatedRequest } from '../middlewares/auth'
import { history, todayInShanghai } from '../services/ledger/plan'
import { planInput } from '../services/ledger/planner'
import { Category } from '../models/category'
import { transcribeAudio } from '../services/deepseek/asr'
import { getAvailableTagsForPrompt, resolveExpenseTagIds } from '../services/voice/resolveTags'

export function validateWrite(plan: any, categories: string[], text = '') {
  if (plan?.action === 'add' && (blocksExpense(text) || hasAmountComparison(text))) {
    return { action: 'ask', message: '这看起来是查账，请说明要查询的时间和条件。' }
  }
  if (plan?.action === 'correct' && typeof plan.target === 'string' &&
      typeof plan.amount === 'number' && plan.amount > 0 && plan.amount < 1e8 &&
      Number(plan.amount.toFixed(2)) === plan.amount) {
    return { action: 'correct', target: plan.target, amount: plan.amount }
  }
  if (plan?.action === 'add' && Array.isArray(plan.items) && plan.items.length &&
      plan.items.length <= 10 && plan.items.every((i: any) =>
        validDate(i?.date) && categories.includes(i.category) &&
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
    if (req.file && context.transcribeOnly===true) return res.json({text})
    const subject=normalizeQuestion(text.replace(/[“「"](.+?)[”」"]/g,''))
    if (unsupportedSubject.test(subject))
      return res.json({text,action:'ask',message:'这里只能查询支出，暂不支持收入、余额或剩余预算。'})
    const tags = await getAvailableTagsForPrompt(room)
    const available = await Category.find({type:'expense',$or:[{isSystem:true},{roomNumber:room}]}).distinct('name')
    const names = {categories:available, tags:tags.map(t=>t.name)}
    const owner=JSON.stringify([room,String(req.user._id)])
    const pending=readClarification(owner,context.pending)
    if(context.pending!=null && !pending)
      return res.json({text,action:'ask',message:'待补充问题已失效，请重新说明完整查询条件。'})
    let prior
    try {
      const source=pending ? (pending.previous && {plan:pending.previous}) : previous
      prior=history(source,names,tags)
    } catch {
      return res.json({text,action:'ask',message:'上一轮条件已失效，请清除筛选或结束对话后重新查账。'})
    }
    const readOnly=!!pending || context.readOnly===true || queryIntent.test(subject)
    const raw = await planInput({
      text, today:todayInShanghai(), names, previous:prior, readOnly,
      preference:typeof preference==='string'?preference.slice(0,500):undefined,
      clarification:pending?.clarification
    })
    if (raw.action==='query') return res.json({...raw,text})
    const plan = validateWrite(raw, available.filter(name=>categories.includes(name)), text)
    if (context.readOnly === true && !['query','ask'].includes(plan.action)) {
      return res.json({ action: 'ask', message: '这里只能查账，请描述要查看的日期和支出。' })
    }
    if ('items' in plan && plan.items) {
      const items = await Promise.all(plan.items.map(async (item: any) => ({
        ...item, tags: (await resolveExpenseTagIds(room, item.tagNames, item.date)).map(t => t.id)
      })))
      return res.json({ text, action: 'add', items })
    }
    if (plan.action==='ask' && pending)
      return res.json({text,action:'ask',message:'仍无法确定条件，请重新完整描述查询。'})
    if (plan.action==='ask' && raw.clarify && (readOnly || prior)) {
      const token=remember(owner,prior,text,plan.message)
      return res.json({...plan,text,pending:token})
    }
    return res.json({ ...plan, text })
  } catch {
    return res.status(502).json({ message: '助手暂时无法解析，请稍后再试' })
  }
}
