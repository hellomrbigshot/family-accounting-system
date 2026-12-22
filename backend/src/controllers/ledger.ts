import { Response } from 'express'
import { AuthenticatedRequest } from '../middlewares/auth'
import { Category } from '../models/category'
import { Expense } from '../models/expense'
import { getAvailableTagsForPrompt } from '../services/voice/resolveTags'
import { baseline,execute } from '../services/ledger/engine'
import { reference } from '../services/ledger/details'
import { check,replace,validate } from '../services/ledger/plan'

export async function analyzeLedger(req:AuthenticatedRequest,res:Response) {
  if(!req.user?._id||!req.user.roomNumber) return res.sendStatus(401)
  const {roomNumber,_id:owner}=req.user
  try {
    const categories=await Category.find({type:'expense',$or:[{isSystem:true},{roomNumber}]}).select('name').lean()
    const tags=await getAvailableTagsForPrompt(roomNumber)
    const names={categories:categories.map(c=>c.name),tags:tags.map(t=>t.name)}
    const p=validate(req.body.plan,names)
    // 固定按钮与自然语言共用计划校验，按钮无需调用模型。
    const patch=req.body.patch
    if(patch) {
      if(patch.kind==='remove') {
        check(['category','amount','memo','tag'].includes(patch.value))
        replace(p,patch.value)
      } else if(patch.kind==='extra') {
        check(['all','regular'].includes(patch.value))
        replace(p,'extra',patch.value==='regular'?{extra:false}:undefined)
      } else if(patch.kind==='period') {
        check(!Array.isArray(p.compare))
        p.start=patch.start
        p.end=patch.end
      } else {
        check(patch.kind==='group')
        p.group=patch.group
        p.metric='total'
        for(const k of ['limit','order','partition','both','compare','sort','having','share'] as const) delete p[k]
      }
      validate(p,names)
    }
    const prior=baseline(p)
    const range=(a:string,b:string)=>({date:{$gte:new Date(a),$lte:new Date(b+'T23:59:59.999Z')}})
    const periods=[range(p.start,p.end)]
    if(prior) periods.push(range(prior[0],prior[1]))
    const data=await Expense.find({userId:owner,$or:periods}).select('category amount description date tags isExtra').limit(20001).lean()
    if(data.length>20000) return res.status(422).json({message:'期间内账单超过两万笔，请缩小范围。'})
    const category=new Map(categories.map(c=>[String(c._id),c.name]))
    const tag=new Map(tags.map(t=>[t.id,t.name]))
    const result=execute(p,data.map(e=>({
      id:String(e._id),date:e.date.toISOString().slice(0,10),category:category.get(String(e.category))||'未分类',
      cents:Math.round(e.amount*100),memo:e.description||'',extra:!!e.isExtra,
      tags:(e.tags||[]).map(id=>tag.get(String(id))||'')
    })))
    const links=(r:{ids:string[],previous:string[]})=>{
      r.ids=reference(owner,r.ids)
      if(prior) r.previous=reference(owner,r.previous)
    }
    links(result)
    result.rows.forEach(links)
    return res.json({...result,plan:p})
  } catch {
    return res.status(422).json({message:'无法完整执行，请缩小范围或检查筛选条件。'})
  }
}
