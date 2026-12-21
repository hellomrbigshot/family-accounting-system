type Tag = { id: string, name: string }
const negative = /(?:排除|除去|不含|不包括|不包含|不要|不算|不统计|不看|去掉|除了|剔除)/
function namesIn(text: string, names: string[]) {
  const matches = [...new Set(names)].filter(name => name && text.includes(name))
  return matches.filter(name => !matches.some(other => other !== name && other.includes(name)))
}
function list(value: unknown): string[] {
  if (value == null || value === '') return []
  if (typeof value === 'string') return [value]
  return Array.isArray(value) ? [...new Set(value)] : []
}
function removed(text: string, name: string) {
  const before = text.slice(0,text.indexOf(name)).split(/[，,。；;]|只看|只统计|保留|之外|以外/).pop() || ''
  return negative.test(before.replace(/(?:排除|不含|不包括|不包含|去掉)(?:日常|额外)/g,''))
}

export function scopePlan(text: string, plan: any, prior: any, categories: string[], tags: Tag[]) {
  const clear = /清除筛选/.test(text)
  for (const field of ['categories','excludeCategories','tags','excludeTags','excludeKeywords']) {
    const arr = plan[field]
    if (arr != null && (!Array.isArray(arr) || arr.length > 12 ||
        arr.some((v: unknown) => typeof v !== 'string' || !v.trim() || v.length > 80))) return null
  }
  const tagNames = tags.map(t => t.name)
  const labels = namesIn(text,tagNames)
  const names = namesIn(text,categories).filter(n => !labels.some(t => t !== n && t.includes(n)))
  if (names.some(n => labels.includes(n)) && !/分类|标签/.test(text)) return null

  function select(key: 'category' | 'tag', found: string[], allowed: string[], reset: boolean) {
    const multi = key === 'category' ? 'categories' : 'tags'
    const except = key === 'category' ? 'excludeCategories' : 'excludeTags'
    const explicit = found.filter(n => !removed(text,n))
    const omitted = found.filter(n => removed(text,n))
    const previous = list(prior[multi] || prior[key])
    const inferred = list(plan[multi]?.length ? plan[multi] : plan[key])
    const include = clear || reset ? [] : explicit.length ? explicit :
      (previous.length ? previous : inferred).filter(n => !omitted.includes(n))
    const exclude = clear || reset ? [] : [...new Set([...list(prior[except]), ...list(plan[except]), ...omitted])]
      .filter(n => !explicit.includes(n))
    if ([...include,...exclude].some(n => !allowed.includes(n)) || include.some(n => exclude.includes(n))) return null
    return { include, exclude }
  }

  const cats = select('category', names.filter(n => !labels.includes(n) || !/标签/.test(text)),categories,
    /不限分类/.test(text) || (!names.length && /所有分类|全部分类/.test(text)))
  const marks = select('tag', labels.filter(n => !names.includes(n) || !/分类/.test(text)),tagNames,/不限标签/.test(text))
  if (!cats || !marks) return null
  if (!clear && !/不限标签/.test(text) && (/标签/.test(text) || prior.tagId) &&
      !marks.include.length && !marks.exclude.length) return null
  const excludeKeywords = clear || /不限备注/.test(text) ? [] :
    [...new Set([...list(prior.excludeKeywords),...list(plan.excludeKeywords)])]
  if (excludeKeywords.length > 12 || excludeKeywords.some(w => typeof w !== 'string' || !w.trim() || w.length > 80)) return null
  // 明确列出的排除项必须逐一落到实际条件，避免只应用其中一项。
  const exclusions = text.match(/(?:除去|排除|去掉|剔除|不含|除了)([^，。！？,?]+?)(?:以外|之外|后的|后|[，,。！？?]|的支出|的消费|的开销|$)/)
  if (exclusions) {
    const parts = exclusions[1].split(/和|、|与/).map(part=>part.trim().replace(/(?:分类|标签)$/, ''))
    const applied = [...cats.exclude,...marks.exclude,...excludeKeywords]
    if (parts.length > 1 && parts.some(part => !/^(日常|额外)(支出|消费)?$/.test(part) &&
        !applied.some(name => part === name || part === '备注' + name))) return null
  }
  if (negative.test(text.replace(/(?:排除|不含|不包括|不包含|去掉|不要|不统计|不看|不算|除了)(?:额外|日常)/g,'')) &&
      !cats.exclude.length && !marks.exclude.length && !excludeKeywords.length) return null
  const ids = (names: string[]) => names.map(name => tags.find(t => t.name === name)!.id)
  if (plan.tagMatch != null && !['any','all'].includes(plan.tagMatch)) return null
  return {
    category: cats.include.length === 1 ? cats.include[0] : '',
    ...(cats.include.length > 1 && { categories:cats.include }),
    ...(cats.exclude.length && { excludeCategories:cats.exclude }),
    ...(marks.include.length === 1 && { tag:marks.include[0], tagId:ids(marks.include)[0] }),
    ...(marks.include.length > 1 && { tags:marks.include, tagIds:ids(marks.include),
      tagMatch: /同时|都带/.test(text) || (plan.tagMatch ?? prior.tagMatch) === 'all' ? 'all' : 'any' }),
    ...(marks.exclude.length && { excludeTags:marks.exclude, excludeTagIds:ids(marks.exclude) }),
    ...(excludeKeywords.length && { excludeKeywords })
  }
}
