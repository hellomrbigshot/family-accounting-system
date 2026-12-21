// 裸数字只允许常见的消费简写。其他描述需要有货币单位、符号或付款动词。
const shorthand = /^(?:今天|昨天|前天)?(?:早饭|早餐|午饭|午餐|中饭|晚饭|晚餐|夜宵|买菜|外卖|咖啡|奶茶|打车|地铁|公交|加油|停车费|水费|电费|话费|房租)$/
const uncertain = /[?？]|多少|改|撤销|删除|如果|别记|不|没|预算|计划|预计|合计|总计|一共|退款|余额|收入|明天|上限|人数|数量|日期|编号|订单号|尾号|共计|人均|每人|统计|查询|查账|假设|打算|单价|还未|准备|想买|原价|优惠|折扣/

export function clearAmounts(text: string, items: { amount: number }[]) {
  if (uncertain.test(text)) return false
  const parts = text.trim().replace(/[。！!]$/, '').split(/[,，、；;。\n]/)
  return parts.length === items.length && parts.every((part, index) => {
    const match = part.trim().match(/^([^\d.,，:：/¥￥+\-]+?)\s*([¥￥]?)(\d{1,8}(?:\.\d{1,2})?)\s*(元|块钱|块)?$/)
    if (!match || Number(match[3]) !== items[index].amount) return false
    const [, label, currency, , unit] = match
    return /[\u4e00-\u9fff]/.test(label) && Boolean(currency || unit ||
      /(?:花了?|付了?|支付了?|消费了?)$/.test(label) || shorthand.test(label))
  })
}
