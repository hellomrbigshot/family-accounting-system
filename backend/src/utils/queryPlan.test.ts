import { queryPlan } from './queryPlan'

const tags = [{ id: 't1', name: '旅行' }, { id: 't2', name: '赡养费' }]
const base = { action: 'query', group: 'category', start: '2026-01-01', end: '2026-01-31' }
const run = (text: string, patch = {}, previous?: unknown) =>
  queryPlan({ ...base, ...patch }, ['餐饮','交通','数码'], text, previous, tags, '2026-03-02')

test.each([
  ['本周支出','2026-03-02','2026-03-02','category'],
  ['上周支出','2026-02-23','2026-03-01','category'],
  ['去年12月支出','2025-12-01','2025-12-31','category'],
  ['本月各分类花了多少？','2026-03-01','2026-03-02','category'],
  ['上个月的支出','2026-02-01','2026-02-28','category'],
  ['今年按天看趋势','2026-01-01','2026-03-02','day'],
  ['去年每月支出','2025-01-01','2025-12-31','month'],
  ['近半年每月支出趋势？','2025-10-01','2026-03-02','month'],
  ['最近7天每天消费','2026-02-24','2026-03-02','day'],
  ['今天共花了多少钱？','2026-03-02','2026-03-02','category'],
  ['昨天花了多少','2026-03-01','2026-03-01','category']
])('常用日期与分组 %s', (text, start, end, group) => {
  expect(run(text)).toMatchObject({ action:'query', start, end, group })
})

test('模型漏字段时从原文补齐条件，按天和仅日常追问保留其他筛选', () => {
  const q = run('今年旅行标签下餐饮超过100元的额外支出，备注含“咖啡”')
  const filters = { category:'餐饮', tag:'旅行', tagId:'t1', keyword:'咖啡', start:'2026-01-01',
    end:'2026-03-02', amountOperator:'gt', amountValue:100 }
  expect(q).toMatchObject({ ...filters, extraOnly:true, regular:false })
  const daily = run('保持筛选条件，按天看趋势', {}, q)
  expect(daily).toMatchObject({ ...filters, group:'day', extraOnly:true })
  const regular = run('只统计日常支出，排除额外支出', {}, daily)
  expect(regular).toMatchObject({ ...filters, group:'day', regular:true, extraOnly:false })
  expect(run('今年花了多少', {}, regular)).toMatchObject({ category:'', keyword:'', regular:false, extraOnly:false })
  expect(run('清除筛选', {}, regular)).not.toHaveProperty('tagId')
  expect(run('清除筛选', {}, regular)).not.toHaveProperty('amountOperator')
})
test.each(['不含额外支出','不包含额外支出','不统计额外支出','只看非额外支出','只看日常支出','排除额外消费'])('%s', text => {
  expect(run(text)).toMatchObject({ regular:true, extraOnly:false })
})
test.each(['不含日常支出','只看额外支出','非日常支出'])('%s', text => {
  expect(run(text)).toMatchObject({ regular:false, extraOnly:true })
})
test.each(['含额外支出','包含额外支出','日常和额外支出'])('%s', text => {
  expect(run(text)).toMatchObject({ regular:false, extraOnly:false })
})
test('备注里的分类或数字不能成为独立筛选', () => {
  const q = run('上月备注含“餐饮超过500元”')
  expect(q).toMatchObject({ keyword:'餐饮超过500元', category:'' })
  expect(q).not.toHaveProperty('amountOperator')
})
test.each(['今年星巴克花了多少', '标签不存在的支出', '今年收入', '今年餐饮总额超过1000的月份',
  '支出前101笔', '按成员统计', '支出中位数', '按周末统计', '排除不存在的项目', '同比最大的一笔'
])('不支持或模型遗漏时不返回普通汇总 %s', text => {
  expect(run(text).action).toBe('ask')
})
test('未知筛选、跨家庭标签和不合规的布尔值拒绝执行', () => {
  for (const patch of [{ sortBy:'amount' }, { tagId:'other' }, { tag:'其他家庭' }, { regular:'false' }]) {
    expect(run('本月支出', patch).action).toBe('ask')
  }
})

test.each([
  ['今年餐饮和交通', {categories:['餐饮','交通']}],
  ['今年不含交通的消费', {excludeCategories:['交通']}],
  ['支出前十笔', {metric:'entries',limit:10,order:'desc'}],
  ['上月最大的一笔餐饮支出', {metric:'entries',limit:1,category:'餐饮'}],
  ['今年消费最少的一笔', {metric:'entries',limit:1,order:'asc'}],
  ['找出今年超过 2000 元的十笔最大支出。', {metric:'entries',amountOperator:'gt',amountValue:2000,limit:10}],
  ['日均消费', {metric:'dailyAverage',group:'day'}],
  ['本月和上月比多了多少', {start:'2026-03-01',compareStart:'2026-02-01',compareEnd:'2026-02-02'}],
  ['这个月为什么比上个月花得多？主要多在哪些分类？', {start:'2026-03-01',compareStart:'2026-02-01',compareEnd:'2026-02-02'}],
  ['最近三个月，哪些分类的消费增长最多？',{start:'2026-03-01',compareStart:'2026-01-01',compareEnd:'2026-01-02',sort:'growth'}],
  ['交通支出同比', {category:'交通',compareStart:'2025-01-01',compareEnd:'2025-01-31'}],
  ['上个月支出环比',{start:'2026-02-01',end:'2026-02-28',compareStart:'2026-01-01',compareEnd:'2026-01-31'}],
  ['按周看餐饮', {category:'餐饮',group:'week'}],
  ['今年按季度统计', {start:'2026-01-01',end:'2026-03-02',group:'quarter'}],
  ['按年看交通', {group:'year'}],
  ['赡养费和旅行标签', {tagIds:['t1','t2'],tagMatch:'any'}],
  ['同时有赡养费和旅行标签的账单', {tagIds:['t1','t2'],tagMatch:'all'}],
  ['每月平均交通费', {category:'交通',metric:'monthlyAverage'}],
  ['介于5000和8000之间',{ranges:['[5000,8000]']}],
  ['100～500元的支出',{ranges:['[100,500]']}],
  ['100到200元或500到800元的支出',{ranges:['[100,200]','[500,800]']}],
  ['单笔超过5000且低于8000',{ranges:['(5000,8000)']}],
  ['消费频率排名前五的分类',{metric:'count',limit:5,sort:'value'}],
  ['今年除去餐饮和交通，平均每个月花多少钱？',{excludeCategories:['餐饮','交通'],metric:'monthlyAverage'}]
] as const)('可组合分析 %s', (text, expected) => {
  expect(run(text)).toMatchObject({action:'query', ...expected})
})
test('自定义两期只允许有效且不同的日期范围', () => {
  const dates = { start:'2026-01-01',end:'2026-01-20',compareStart:'2025-05-03',compareEnd:'2025-05-12' }
  expect(run('对比两个时段', dates)).toMatchObject(dates)
  expect(run('对比两个时段',{...dates,compareEnd:'2025-05-01'}).action).toBe('ask')
})
test('保留筛选，更改分组并清除', () => {
  const prior = run('今年餐饮和交通100到200元的支出')
  expect(run('按周看',{},prior)).toMatchObject({categories:['餐饮','交通'],ranges:['[100,200]'],group:'week'})
  expect(run('清除筛选',{},prior)).not.toHaveProperty('categories')
})

test('本周一只与上周一对比，季度与上季度相同进度对比', () => {
  expect(run('本周比上周多花多少')).toMatchObject({compareStart:'2026-02-23',compareEnd:'2026-02-23'})
  expect(run('本季度比上季度多花多少')).toMatchObject({compareStart:'2025-10-01',compareEnd:'2025-12-02'})
})
test('占比不能误判为时间比较，排除项不能部分丢失', () => {
  expect(run('今年餐饮占总支出的比例是多少')).toMatchObject({share:true,category:'餐饮'})
  expect(run('今年餐饮占比多少')).toMatchObject({share:true,category:'餐饮',metric:'total'})
  expect(run('今年除去餐饮和不存在的项目，平均每个月花多少钱').action).toBe('ask')
})
test('仅更改筛选不丢失单笔排行，按周看趋势恢复合计', () => {
  const prior = run('今年最便宜的三笔')
  expect(run('只看餐饮',{metric:'total',order:'desc'},prior)).toMatchObject({metric:'entries',order:'asc',limit:3})
  expect(run('按周看趋势',{},prior)).toMatchObject({metric:'total',group:'week',start:'2026-01-01',end:'2026-03-02'})
})
test('排除备注按字面量处理，不能反向包含或误提取分类金额', () => {
  const prior = run('今年排除备注含“交通超过100元”',{keyword:'交通超过100元'})
  expect(prior).toMatchObject({action:'query',keyword:'',category:'',excludeKeywords:['交通超过100元']})
  expect(prior).not.toHaveProperty('amountOperator')
  expect(run('不限备注',{},prior)).not.toHaveProperty('excludeKeywords')
})

test('排除带引号的备注仍是追问，日期、分类和金额不丢失', () => {
  const prior = run('今年餐饮超过5000元的支出')
  expect(run('排除备注含“年费”',{},prior)).toMatchObject({
    start:'2026-01-01',category:'餐饮',amountOperator:'gt',amountValue:5000,excludeKeywords:['年费']
  })
})
test('区分离散金额、闭区间和千分位多区间，不能部分执行', () => {
  expect(run('今年100元和500元的餐饮支出')).toMatchObject({ranges:['[100,100]','[500,500]']})
  expect(run('介于100元和500元之间')).toMatchObject({ranges:['[100,500]']})
  expect(run('1,000到2,000元或3000到4000元的支出')).toMatchObject({ranges:['[1000,2000]','[3000,4000]']})
  expect(run('今年，1,000到2,000元，3,000到4,000元')).toMatchObject({ranges:['[1000,2000]','[3000,4000]']})
  expect(run('1万到2万元或3000到4000元的支出').action).toBe('ask')
  expect(run('今年餐饮总额在100到500元的月份').action).toBe('ask')
})
test('占全部分类不应清空指定分类，比较非相邻月份不默认使用上月', () => {
  expect(run('今年餐饮和交通占全部分类多少')).toMatchObject({share:true,categories:['餐饮','交通']})
  expect(run('今年3月比1月多花了多少')).toMatchObject({
    start:'2026-03-01',end:'2026-03-02',compareStart:'2026-01-01',compareEnd:'2026-01-02'
  })
})
test('清除筛选时舍弃模型复制的旧排名', () => {
  const prior = run('本月最贵的三笔')
  const out = run('清除筛选',{metric:'entries',limit:3,order:'desc'},prior)
  expect(out).toMatchObject({metric:'total',start:'2026-03-01'})
  expect(out.action === 'query' && out.limit).toBeUndefined()
})
