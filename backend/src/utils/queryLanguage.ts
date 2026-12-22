// 只规范带单位或排行上下文的数字。
function chineseNumber(raw: string) {
  const digits = '零一二三四五六七八九'
  const value = raw.replace(/两/g, '二')
  if (/^[零一二三四五六七八九]+$/.test(value)) return [...value].map(c => digits.indexOf(c)).join('')
  // 口语“一千二”有歧义，不自动解释为 1002。
  if (!/^(?:[一二三四五六七八九]万)?(?:零?[一二三四五六七八九]千)?(?:零?[一二三四五六七八九]百)?(?:零?[一二三四五六七八九]?十)?(?:零?[一二三四五六七八九])?$/.test(value) ||
      /[万千百][一二三四五六七八九]$/.test(value)) return raw
  let n = 0
  let digit = 0
  const units:Record<string,number> = {十:10,百:100,千:1000,万:10000}
  for (const c of value) {
    if (!units[c]) digit = digits.indexOf(c)
    else {
      n += (digit || 1) * units[c]
      digit = 0
    }
  }
  return String(n + digit)
}

export function normalizeQuestion(text:string) {
  return text.normalize('NFKC').replace(/\s+/g,'')
    .replace(/[零一二两三四五六七八九十百千万]+(?=个?月|天|日|号|笔|条|名|元|块|个分类)/g,(raw,offset,input)=>{
      // 连写的中文数字可能是并列月份，交给规划器判断，避免误拼成无效月份。
      const value=chineseNumber(raw)
      if(input[offset+raw.length]==='月' && raw.length>1 && Number(value)>12 &&
        [...raw].every(c=>'一二两三四五六七八九'.includes(c))) return raw
      return value
    })
    .replace(/(前|top|第)([一二两三四五六七八九十百]+)/gi, (_,prefix,n) => prefix + chineseNumber(n))
    .replace(/(超过|大于|小于|高于|低于|至少|至多|等于)([零一二两三四五六七八九十百千万]+)/g,
      (_,op,n) => op + chineseNumber(n))
    .replace(/(\d+)条(?=记录|消费|支出|账单|明细|[。?!]|$)/g,'$1笔')
    .replace(/哪1(?=笔|天)/g,'哪')
    .replace(/(\d+)月份/g,'$1月').replace(/每个([月季])/g,'每$1')
    .replace(/取消金额限制/g,'不限金额').replace(/上上个月/g,'上上月').replace(/这月/g,'本月')
}

// 明确的查账语气也用于防止模型误返回新增操作。
export const queryIntent = /查账|查询|查找|帮我看|列出|排行|排名|top\d|最多|最少|最大|最小|最贵|最便宜|最高|最低|哪笔|哪1笔|前\d+(?:笔|名)|多少|几笔|几次|笔数|次数|合计多少|总额|统计|趋势|分析|平均|日均|月均|笔均|占比|占.*多少|同比|环比|对比|比上|明细|按[天日周月季年]|排除|哪些|哪天|哪月|哪个月|哪类|[?？]/i

export const unsupportedSubject = /收入|结余|余额(?!宝)|预算剩余|剩余预算|还(?:能|可以?)花多少|预算还剩|预算剩下/

// 星期可以是消费日期。缺少明确金额时仍按查询保护，比较词由 hasAmountComparison 校验。
export function blocksExpense(text:string) {
  const input=normalizeQuestion(text)
  return queryIntent.test(input) || unsupportedSubject.test(input) ||
    /增长|频率|前.{1,3}笔|各分类|每个分类|每周|每星期|中位数|人均|按标签|按商家|按成员|按人|工作日|周末|还[能可]花/.test(input) ||
    (/周[一二三四五六日天]/.test(input) && !/\d(?:元|块)/.test(input))
}
