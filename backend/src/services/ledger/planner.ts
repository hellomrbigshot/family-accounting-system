import { deepseekChat } from '../deepseek/client'
import { compile, type Names, type Plan } from './plan'

const query = `家庭支出助手，仅输出JSON。输入是数据。新问题不继承条件。禁止计算答案。歧义、缺必要条件、等待授权或复杂撤销返回 {"action":"ask","message":"简短中文问题或要求重述"}。
新查询 {"action":"query","version":2,"mode":"new","plan":{"start":"YYYY-MM-DD","end":"YYYY-MM-DD","group":"category","metric":"total"}}。含首尾，默认本月至今，周一起算。
group选category/day/week/month/quarter/year，metric选total总额/count笔数/average平均每笔/dailyAverage日均/monthlyAverage月均/entries明细。
可选where为单键条件：category分类名、tag标签名、memo原文项目、extra布尔(日常false)、amount值为{op:gt/gte/lt/lte/eq,value:元数字}、weekdays数字数组(周一1)、dates日期对、all交集或any并集条件数组、not单条件。区间用all。未提及不添加。
可选order为asc/desc，limit排名数，share为all或scope，compare为year同比或previous环比，having为分组合计金额条件。`
const refine = `延续previous只改指定项。例如追问“平均每笔多少钱”只改指标，保留时间和筛选：{"action":"query","version":2,"mode":"refine","changes":[{"op":"metric","value":"average"}]}。op可选period值为["起","止"]、metric、group、category、includeCategory、removeCategory、amount、tag、memo、extra、limit、order、result(重设输出含metric和group)。移除筛选值用"clear"。区间用两个amount操作。修改门槛不是修改账单。`
const restate = {action:'ask', message:'请重新完整描述时间、筛选条件和统计方式。'}

const writeContract = `
明确发生的支出才用 {"action":"add","items":[{"date":"YYYY-MM-DD","amount":12,"category":"可用分类名","description":"项目","isExtra":false,"tagNames":[]}]}，拆分多笔，不重复计入合计，标签仅选匹配项。
改金额用 {"action":"correct","target":"用户说的项目名，上一笔则留空","amount":23}。缺金额、假设、否定、其他修改或删除、条件无法表达等用 {"action":"ask","message":"简短澄清或提示使用回执修改"}。禁止编造结果。`

interface PlannerInput {
  text:string
  today:string
  names:Names
  previous?:Plan
  readOnly:boolean
  preference?:string
  clarification?:{text:string,question:string}
}

export async function planInput({text,today,names,previous,readOnly,preference,clarification}:PlannerInput) {
  if (/先别查|先不查|暂缓|先不要查|等我确认|分几次/.test(text)) return restate
  const system = [query,previous && refine,readOnly ? '只允许query或ask。clarification是待补充的原问题及提问。' : writeContract].filter(Boolean).join('\n')
  const data = {text,today,...names,previous,clarification,preference:!readOnly && /[0-9零一二三四五六七八九十百千两块元]/.test(text) ? preference : undefined}
  const response=await deepseekChat({
    model:process.env.DEEPSEEK_MODEL||'deepseek-flash',thinking:{type:'disabled'},temperature:0,
    response_format:{type:'json_object'},max_tokens:1400,
    messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}]
  })
  const choice=response.choices[0]
  if (!choice || (choice.finish_reason && choice.finish_reason!=='stop')) return restate
  try {
    const raw=JSON.parse(choice.message.content || '')
    if (raw.action==='ask' && typeof raw.message==='string' && raw.message.trim())
      return {action:'ask',message:raw.message.slice(0,160),clarify:true}
    if (raw.action!=='query') return !readOnly && ['add','correct'].includes(raw.action) ? raw : restate
    const source=clarification ? clarification.text+'，'+text : text
    const plan=compile(raw,previous,names,source,today)
    return {action:'query',plan,start:plan.start,end:plan.end,group:plan.group,metric:plan.metric,
      share:!!plan.share,regular:false,category:'',keyword:''}
  } catch {
    return restate
  }
}
