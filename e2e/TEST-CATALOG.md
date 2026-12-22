# TEST 目录 — AC 与自动化映射

> 主索引：每条验收标准（AC）的 VERIFY 场景、TEST 断言、覆盖类型。  
> 更新时机：新功能 GREEN 前必须更新本表；同步修改 `e2e/scripts/*.sh` 与 `workflow/history/features/<模块>/GREEN.md`。

**覆盖类型**

| 类型 | 含义 |
|------|------|
| **automated** | `pnpm test:e2e` 守门脚本中有对应断言 |
| **smoke** | 仅入口级断言（页面可达、关键字存在） |
| **verify-only** | 仅在 VERIFY 阶段按 `e2e/scenarios/*.md` 探索验证，需写明原因 |

AC 定义以 `workflow/history/features/<模块>/SPEC.md` 为准；本表只记录测试映射。

---

## auth

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 登录成功 | [auth.md](scenarios/auth.md) 步骤 2–3 | `auth.sh`：登录后「本月总览」「最近支出」 | automated |
| AC-2 登录失败 | [auth.md](scenarios/auth.md) 步骤 6–7 | `auth.sh`：错误密码停留 `/login` | automated |
| AC-3 注册 | [auth.md](scenarios/auth.md) 注册说明 | — | verify-only（避免重复创建账号） |
| AC-4 退出登录 | [auth.md](scenarios/auth.md) 步骤 4–5 | `auth.sh`：`ab_logout` | automated |

## home

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 本月总览 | [home.md](scenarios/home.md) 步骤 3 | `smoke.sh`：「本月总览」 | smoke |
| AC-2 超预算展示 | [home.md](scenarios/home.md) 步骤 7 | — | verify-only（依赖当月数据） |
| AC-3 最近支出 | [home.md](scenarios/home.md) 步骤 4 | `smoke.sh`：「最近支出」 | smoke |
| AC-4 快捷入口 | [home.md](scenarios/home.md) 步骤 5–6 | — | verify-only |

## budget

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 打开预算弹窗 | [budget.md](scenarios/budget.md) | `smoke.sh`：点击「设置预算」+「预算金额」 | smoke |
| AC-2 保存预算 | [budget.md](scenarios/budget.md) | — | verify-only（表单交互） |

## expenses

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 列表展示 | [expenses.md](scenarios/expenses.md) 步骤 2–3 | `smoke.sh`：「支出记录」 | smoke |
| AC-2 新增支出 | [expenses.md](scenarios/expenses.md) 步骤 5–7 | — | verify-only（Vant 表单/数字键盘） |
| AC-3 编辑 / 删除 | [expenses.md](scenarios/expenses.md) 步骤 11–14 | — | verify-only（左滑删除） |
| AC-4 搜索 | [expenses.md](scenarios/expenses.md) 步骤 8 | — | verify-only |
| AC-5 日期范围 | [expenses.md](scenarios/expenses.md) 步骤 9 | — | verify-only |
| AC-6 日历跳转 | [expenses.md](scenarios/expenses.md) 步骤 10 · [calendar.md](scenarios/calendar.md) | — | verify-only |
| AC-7 统计笔数 (#40) | [expenses.md](scenarios/expenses.md) 步骤 3–4 | `smoke.sh`：`ab_assert_expense_stats_badge` | **automated** |
| AC-8 列表分页 (#3) | [expenses.md](scenarios/expenses.md) 步骤 15–16 | `smoke.sh`：`ab_assert_expense_scroll`（有数据时滚到末条；多页验证需 >20 条） | **automated** |
| AC-9 虚拟滚动 (#3) | [expenses.md](scenarios/expenses.md) 步骤 15 | `smoke.sh`：`ab_assert_expense_virtual_list` | **automated** |
| AC-10 移动端容器滚动 | [expenses.md](scenarios/expenses.md) 移动端滚动回归 | `smoke.sh`：`ab_assert_expense_scroll` | **automated** |
| AC-11 尺寸变化与重新查询 | [expenses.md](scenarios/expenses.md) 移动端滚动回归 | agent-browser 小屏/横屏、搜索再清空 | verify-only（多尺寸及搜索组合交互） |
| AC-12 大数据动态行高 | [expenses.md](scenarios/expenses.md) 大数据动态行高回归 | agent-browser + 真实 API 隔离 2,003 条数据，XHR/错误断言 | verify-only（大批量临时数据准备和清理，不加入轻量守门） |

## filters

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 管理筛选器 | [filters.md](scenarios/filters.md) 步骤 3–5 | — | verify-only（永久） |
| AC-2 应用筛选器 | [filters.md](scenarios/filters.md) 步骤 6–7 | — | verify-only |
| AC-3 清除筛选 | [filters.md](scenarios/filters.md) 步骤 8–9 | — | verify-only |

## calendar

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 日历页 | [calendar.md](scenarios/calendar.md) | `smoke.sh`：「支出日历」 | smoke |
| AC-2 跳转支出列表 | [calendar.md](scenarios/calendar.md) | — | verify-only |

## categories

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 分类列表 | [categories.md](scenarios/categories.md) | `smoke.sh`：「分类管理」 | smoke |
| AC-2 CRUD | [categories.md](scenarios/categories.md) | — | verify-only |

## tags

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 普通标签 | [tags.md](scenarios/tags.md) | `smoke.sh`：「标签管理」 | smoke |
| AC-2 限时标签 | [tags.md](scenarios/tags.md) | — | verify-only |
| AC-3 归档标签 | [tags.md](scenarios/tags.md) | — | verify-only |
| AC-4 语音 AI tag 匹配 (#52) | `resolveTags.test.ts`：精确/模糊/日期过滤 | `pnpm --filter backend test` | **automated** |

## deepseek（StepFun → DeepSeek 迁移）

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 DeepSeek ASR 转写短中文 | [voice.md](scenarios/voice.md) 真实 ASR | — | verify-only（外部付费 API） |
| AC-2 转写结果解析并回填表单 | [voice.md](scenarios/voice.md) 字段回填 | `voice.test.ts` / `parseExpense.test.ts` + `voice-tags.sh` | automated（真实语义效果另做 VERIFY） |
| AC-3 配置不再依赖 StepFun | [VERIFY.md](../workflow/current/VERIFY.md) V-3 | `.env.example` / 部署透传 DeepSeek 变量 | verify-only（配置与外部账号） |

## voice（语音识别与标签回填，2026-11-09）

AC 定义：[voice/SPEC.md](../workflow/history/features/voice/SPEC.md)。

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 当前 Key 的 ASR 可用范围 | [voice.md](scenarios/voice.md) 模型权限矩阵 | — | verify-only（外部账户权限、额度与付费 API） |
| AC-2 旧标签及语义匹配 | [voice.md](scenarios/voice.md) 合成语音与候选 | `voice.test.ts` / `parseExpense.test.ts` + `voice-tags.sh` 首次选中 | automated（真实语义效果另做 VERIFY） |
| AC-3 历史日期与标签边界 | [voice.md](scenarios/voice.md) 日期/归档 | `voice.test.ts` / `resolveTags.test.ts` | automated（后端确定性回归） |
| AC-4 首次选中、重录替换、手动取消 | [voice.md](scenarios/voice.md) 表单 | `voice-tags.sh`，默认 `pnpm test:e2e` 执行 | automated |
| AC-5 解析输出截断 | [voice.md](scenarios/voice.md) token 上限 | `parseExpense.test.ts` 拒绝 length 响应 | automated（后端确定性回归） |

后端回归：`pnpm --filter family-accounting-system-backend test -- --runInBand`。浏览器守门使用合成麦克风及语音 API 响应，不依赖付费 API 或 DEV bridge。

## reports

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 报表入口 | [reports.md](scenarios/reports.md) | `smoke.sh`：「支出分析」 | smoke |
| AC-2 图表 / 统计 | [reports.md](scenarios/reports.md) | — | verify-only |
| AC-3 加载态 | [reports.md](scenarios/reports.md) | — | verify-only |
| AC-4 报表配色 | [reports.md](scenarios/reports.md) | ledger.sh 核对趋势柱两档绿色及两张环图的分类图例 | automated |

## pwa

| AC | VERIFY | TEST 断言 | 类型 |
|----|--------|-----------|------|
| AC-1 安装提示 | [pwa.md](scenarios/pwa.md) | — | verify-only（环境相关） |
| AC-2 更新提示 | [pwa.md](scenarios/pwa.md) | — | verify-only |

---

## 新功能 TEST 要求（方案 A）

每个 Issue / 新 AC 在 GREEN 前必须满足 **至少一条**：

1. 在 `e2e/scripts/smoke.sh` 或 `auth.sh` 增加 **1～2 条与本 AC 相关的确定性断言**；或
2. 新增 `e2e/scripts/<模块>-issue-<N>.sh`，并在本表登记；或
3. 明确标注 **verify-only** 并写清原因（不得默认全部 verify-only）。

完成后更新：`TEST-CATALOG.md` → 模块 `GREEN.md` → `workflow/current/TEST.md`。

## 运行策略

| 时机 | 命令 |
|------|------|
| 单功能完成 | `pnpm test:e2e`（auth + smoke） |
| 发版前 | `pnpm test:e2e` + `bash e2e/scripts/verify-history.sh` |
| 大重构 | 同上 |

CI 不跑 E2E；本地 / 发版前执行。

### 家庭助手

| AC | 覆盖 | 脚本或说明 |
|---|---|---|
| AC-1 | automated | assistant.sh 模拟多笔小额和语音大额待确认 |
| AC-2 | automated | assistant.sh 逐笔撤销。金额纠错弹窗另见 [探索步骤](scenarios/assistant.md) |
| AC-3 | automated | assistant.sh 分组金额、占比及移动布局 |
| AC-4 | verify-only | [本机偏好](scenarios/assistant.md)，避免更改测试家庭已有设置 |
| AC-5 | automated | assistant.sh 最大单笔提示，预算边界由探索步骤补充 |
| AC-6 | automated | assistant.sh 模拟数量误识别，assistantAmount.test.mjs 检查日期、简写和金额对应 |
| AC-7 | automated | assistant.sh 验证重试编号不变，expenseCreate.test.ts 检查唯一索引、重放与冲突 |
| AC-8 | automated | assistant.sh 暂停解析，模拟离页取消和 Cookie 变化，确认无新增写入 |
| AC-9 | automated | expenseStats.test.ts 验证多分类 ObjectId 条件与非法输入，分页合计另用临时数据库复核 |
| AC-10 | verify-only | [部署检查](scenarios/assistant.md)，实际触发依赖 GitHub 和生产环境，避免测试发布 |
| AC-11 | automated | ledger.test.ts 覆盖阈值解析与追问，expenseStats.test.ts 断言先按单笔筛选再聚合，assistant.sh 回归原问题 |
| AC-12 | automated | assistant.sh 检查条件和全部明细链接，ledger.sh 核对统计请求、分组下钻及分页金额条件；[边界复核](scenarios/assistant.md) |
| AC-13 | automated | queryDates.test.ts、expenseStats.test.ts 检查时段和多条件匹配，ledger.sh 核对统计、明细与分页的标签、金额、备注和额外支出条件 |
| AC-14 | automated | assistant.sh 检查按天和仅日常不重复调用模型，ledger.test.ts 检查追问与清除 |
| AC-15 | automated | assistant.test.ts 检查误写入，ledger.test.ts 拒绝未知标签和遗漏条件，另见[场景](scenarios/assistant.md) |
| AC-16 | automated | ledger.test.ts、expenseStats.test.ts 检查分类、标签、排除、区间并集与交集 |
| AC-17 | automated | ledger.sh 检查单笔链接与分类占比，ledgerMath.test.mjs 检查笔数排行，expenseStats.test.ts 检查先筛选再排名 |
| AC-18 | automated | ledgerMath.test.mjs 验证跨年周、季度、零消费周期及均值，ledger.sh 检查半年月均 |
| AC-19 | automated | ledger.test.ts 检查比较日期，ledgerMath.test.mjs 覆盖增量、增幅及零基期，ledger.sh 核对两期明细链接 |
| AC-20 | automated | assistant.sh、ledger.sh 覆盖追问与明细，ledger.test.ts 检查歧义及条件继承，另见[隔离复核](scenarios/assistant.md) |
| AC-21 | automated | ledger.test.ts 核对引号备注、清除排行、离散金额、区间并集、占比和基期 |
| AC-22 | automated | ledger.test.ts 覆盖年度单笔排行、笔数边界和复合条件。assistant.sh 模拟响应检查十笔展示与链接 |

### 首页对话改版

| AC | 覆盖 | 脚本或说明 |
|---|---|---|
| UI-1 | automated | smoke.sh 首页总览、最近支出和预算弹窗，assistant.sh 消费摘要 |
| UI-2 | automated | voice-tags.sh 更多入口及语音填表，assistant.sh 常驻输入和语音记账 |
| UI-3 | automated | assistant.sh 连续追问、结束、金额内联修改、撤销和大额确认 |
| UI-4 | automated | assistant.sh 手机宽度、底部输入区与滚动容器、导航边界 |

### 首页细节打磨

| AC | 覆盖 | 说明 |
|---|---|---|
| P1 | automated | assistant.sh 检查空闲输入栏、速览快捷问题、查询后隐藏及输入时的入账提示 |
| P2 | automated | assistant.sh 检查首页金额颜色，布局和图标另做视觉核对 |
| P3 | verify-only | 字距、留白及首屏可读性依赖视觉对比，步骤见 scenarios/assistant.md |

### 账本全站改版

| AC | 覆盖 | 断言 |
|---|---|---|
| S1 | automated | ledger.sh 查看分日标题、智能查账、清除及 category/keyword/page/isExtra 请求，smoke.sh 长列表分页 |
| S2 | automated | ledger.sh 峰值占比、自然语言切换筛选与点击明细，assistant.sh 追问 |
| S3 | automated | expenseStats.test.ts 后端分组、房间、分类、备注、日期隔离及旧日历兼容，assistant.sh 聚合响应 |
| S4 | automated | ledger.sh 热度标记、偏高及单日下钻 |
| S5 | automated | smoke.sh 管理页和更多，ledger.sh 标签直达，auth.sh 登出 |

### 窄屏与桌面交互精修

| AC | 覆盖 | 说明 |
|---|---|---|
| U1 | automated | ledger.sh 在 320px 验证完整日期、月份、快捷范围与回到本月 |
| U2 | automated | ledger.sh 无数据扩大至近一年、日期自定义与图表下钻 |
| U3 | automated | ledger.sh 搜索分类、无结果和菜单可点区域；标签编辑取消另行浏览器复核 |
| U4 | verify-only | 多列间距与触达体验需人工判断，见 scenarios/assistant.md |
| U5 | automated | pnpm test:e2e 及上述视口断言，主观评价单列 |

### 前端类型修复

| AC | 覆盖 | 说明 |
|---|---|---|
| T1 | automated | pnpm --dir frontend type-check 检查 tsconfig.app.json，前端 build 先执行同一检查 |
| T2 | automated | smoke.sh 检查虚拟列表与滚动，ledger.sh 检查报表下钻及分类菜单。DEV 桥异常参数另见 scenarios/assistant.md |

### 森林绿主题

| AC | 覆盖 | 说明 |
|---|---|---|
| G1 | automated | smoke.sh 检查全局背景色及无背景图片。登录、注册和卡片层次另见 scenarios/assistant.md |
| G2 | automated | smoke.sh 检查 AI 图标前景和底色。图表、弹窗、预算提醒及用户色需视觉复核 |

### 主题按钮与 PWA 资源

| AC | 覆盖 | 说明 |
|---|---|---|
| B1 | automated | auth.sh、ab_logout 检查登录按钮、退出与确认文字的计算颜色。提示样式另见 scenarios/pwa.md |
| B2 | automated | auth.sh 校验单一清单、可遮罩图标及所有安装图标和 Apple 图标的实际尺寸。生产缓存及系统安装另行验证 |

### PWA 确认更新

| AC | 覆盖 | 说明 |
|---|---|---|
| U1 | verify-only | 需同源两个生产包和真实 SW，见 scenarios/pwa.md |
| U2 | automated | smoke.sh 验证版本号、检查入口和无 SW 环境反馈。生产前台与计时检查另行验证 |
| U3 | verify-only | 需带等待 worker 或开发桥模拟，检查延后、草稿及录音保护，见 scenarios/pwa.md |
| U4 | verify-only | 浏览器激活、缓存和版本切换时序依赖生产包，见 scenarios/pwa.md |

### 家庭账本图标定稿

| AC | 覆盖 | 说明 |
|---|---|---|
| I1 | automated | auth.sh 校验登录标识与 SVG 引用一致、两种 favicon 可解码、安装图标尺寸符合清单 |
| I2 | verify-only | 离线读取、遮罩裁切与视觉辨识需要生产包和浏览器模拟，见 scenarios/pwa.md |

### 家庭助手查账 V2 · 2026-12-22

| AC | 覆盖 | 断言 |
|---|---|---|
| AC-23 | automated | ledger.test.ts 覆盖指标与分组，固定查询由 assistant.sh 覆盖 |
| AC-24 | automated | queryDates.test.ts、ledger.test.ts 核对日期、金额和排名笔数 |
| AC-25 | automated | ledger.test.ts 核对继承、排名和取消对比 |
| AC-26 | automated | ledger-plan.sh、assistant.sh 复核明细，assistant.test.ts 保护写入意图 |
| AC-27 / Q1 | automated | ledger.test.ts 拒绝丢失条件，ledger-plan.sh 对照固定账本 |
| AC-28 / Q2 | automated | ledger.test.ts 连续追问、切换统计、对比清除，ledger-plan.sh 独立 F01–05 的实际选集 |
| AC-29 / Q3 | automated | pnpm test:e2e ledger-plan 启动本机临时 mongod，D01–20 逐笔、合计、分母、行明细与分页 |
| AC-30 / Q4 | automated | ledger.test.ts 非法字段、只读防写、超时截断与引用隔离，ledger-plan.sh 跨家庭 X |
| AC-31 / Q5 | automated | assistant.sh 断言 V2 分月榜、总链接及行链接和旧统计兼容，ledger.sh 覆盖报表与支出页。真实麦克风与模型效果另行验证 |

### 家庭助手语义与追问复核

| AC | 覆盖 | 断言 |
|---|---|---|
| AC-32 | automated | ledger.test.ts、ledger-plan.sh 覆盖比较、分母、选集及排序。旧版模型实验仅作历史记录 |
| AC-33 | automated | ledger.test.ts 覆盖类别增删、标签交并、取消占比、待澄清与历史隔离、清除排名与冲突 |
| AC-34 | automated | ledger.test.ts 复核金额临界值和误删标签，ledger-plan.sh 复核隔离明细，assistant.sh 与 ledger.sh 检查浏览器流程 |

### 多轮待澄清与长对话（历史版本）

AC-35 至 AC-45 对应已退役的多轮草稿和复核实验，原始成绩和限制见助手 GREEN.md。当前自动化覆盖见 AC-46 起。

### 家庭助手单次规划

| AC | 覆盖 | 断言 |
|---|---|---|
| AC-46 | automated | assistant.sh 校验快捷查询与切换分组不调用模型、日期和支出类型。复杂组合删除仅允许独立维度 |
| AC-47 | automated | backend/src/controllers/simpleAssistant.test.ts 模拟模型，检查调用上限、澄清和失败路径 |
| AC-48 | automated | assistant.sh 模拟麦克风和时钟，倒计时后转写回填，手动结束仍可发送。真实设备收音质量需真机验证 |
| AC-49 | automated | ledger.test.ts 与 simpleAssistant.test.ts 检查单次规划、非法输出拒绝、条件清除、金额区间和精确计算 |
| AC-50 | automated | conversation.test.ts 验证过期及归属，simpleAssistant.test.ts 验证一次澄清。pnpm test:e2e dialogue 检查重述、重试与取消 |
| AC-51 | automated | simpleAssistant.test.ts 校验上月餐饮改笔均保留日期与分类、114 元三笔得到 38 元、仅一次调用。真实模型复测记录见 backend/eval/daily-20261222/average-recheck.json |
| AC-52 | automated | ledger.test.ts 校验从快捷查询继续追问。assistant.sh、ledger.sh 验证快捷查询、预设报表及明细入口 |
| AC-53 | automated | queryDates.test.ts 覆盖账期。assistant.test.ts 拒绝误记账。ledger.test.ts 与 ledger-plan.sh 检查边界、排名、筛选及家庭隔离 |
| AC-54 | automated | ledger.test.ts 模拟漏上限、错开闭边界、否定和并集，校验有效双阈值与多区间 |
| AC-55 | automated | ledger.test.ts 校正今天与本年度，检查最高和最低五笔数量、方向 |
| AC-56 | automated | simpleAssistant.test.ts 验证收入、结余、余额和剩余预算零模型调用 |
| AC-57 | automated | simpleAssistant.test.ts 验证标签 ID 与家庭及名称一致，pnpm test:e2e ledger-refresh 从标签入口提交 |
| AC-58 | automated | pnpm test:e2e ledger-refresh 模拟编辑和删除，检查统计、明细 ID 和助手请求次数 |
| AC-59 | automated | ledger.test.ts 覆盖月初连续七天和明确本月同期两种基期 |
| AC-60 | automated | ledger.test.ts 检查周内日期、年度子区间和周初环比 |
| AC-61 | automated | ledger.test.ts 检查清除分类后两类占比分母的处理 |
| AC-62 | automated | ledger.test.ts 分别检查分类并集、金额并集及错误交集 |
| AC-63 | automated | assistant.sh 检查录音互斥、超时仅回填和手动结束发送 |
| AC-64 | automated | assistant.test.ts 区分星期消费、余额宝支付和统计问题 |
