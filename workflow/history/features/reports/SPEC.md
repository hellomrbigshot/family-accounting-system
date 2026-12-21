# SPEC — 验收标准 [追溯]

> source: retroactive | 页面：`/reports`

## 验收标准

### AC-1：日期查询

- **Given**：用户在支出分析页
- **When**：选择起止日期并点击查询
- **Then**：展示该时间段总支出、额外支出统计

### AC-2：图表

- **When**：查询成功
- **Then**：展示趋势分析、分类分析图表（ECharts）

### AC-3：加载态

- **When**：数据请求中
- **Then**：显示骨架屏，完成后展示内容

## 实现记录

`views/Reports.vue` `TrendAnalysis.vue` `CategoryAnalysis.vue` `stores/report.ts`

## 分析页配色统一
- AC-4 日、周、月趋势中最高值用墨绿，其他值用浅绿。分类环图与图例共用柔和色板，相同分类在全部和额外支出中同色，保留自定义标签色。核查页面底部背景及 PWA 主题，不更改分析口径。

实现记录
- TrendAnalysis.vue 从现有主题读取两档绿色。CategoryAnalysis.vue 按总支出降序分配柔和色板，两张环图共用分类 ID 对应的颜色。main.css 让根节点与页面底色保持一致。
