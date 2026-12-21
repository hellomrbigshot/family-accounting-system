# 家庭助手 · 2026-12-18
agent-browser 移动端模拟，真实本地登录，拦截模型、消费和分类接口。检查汇总 25.25 元、100% 占比、偏好入口、无水平溢出、两笔独立回执、撤销后只余一笔、模拟语音 1200 元要求确认。首次按角色定位未触发按钮，改为限定在助手区域内匹配，单独验证通过。未调用真实付费模型。

## TEST 与 GREEN
2026-12-18 · feat/ai-accounting

- 前后端类型检查通过，后端 5 套 26 个 Jest 测试通过。
- pnpm test:e2e 通过 auth、smoke、voice-tags、assistant。AC-1/2/3/5 自动化断言见 e2e/scripts/assistant.sh。
- AC-4 偏好跨房间验证及其他人工边界见 [探索步骤](../../../../e2e/scenarios/assistant.md)。未实测跨房间、真实模型效果、真机录音和生产写入。

## 首页对话改版 · 2026-12-18
agent-browser iPhone 15 模拟，模拟支出与模型结果。首次登录时 Teleport 目标还未挂载，调整为 mounted 后渲染，复测首页、分析、偏好和多笔回执截图，底部输入与导航分区显示。截图在本地 e2e/artifacts/chat-*.png。未真机测试系统键盘。

pnpm test:e2e 四组通过。UI-1 至 UI-4 覆盖见 TEST-CATALOG。Vite 生产构建通过。vue-tsc --noEmit -p tsconfig.app.json 仍有 18 项既有错误，逐项对比 HEAD 无新增。

## 首页细节打磨 · 2026-12-18
VERIFY 使用 agent-browser iPhone 15 模拟和相同样例数据，核对首页、图表、偏好、回执。首屏可完整看到三笔，快捷问题移出底部。未验证真机软键盘。
TEST 更新快捷入口定位后 pnpm test:e2e 四组通过。P1/P2 自动化与 P3 视觉复核见 TEST-CATALOG。Vite 构建成功，应用级类型检查仍有改版前相同的 18 个错误。

## 账本全站改版 · 2026-12-19
本地开发环境、agent-browser iPhone 15。真实测试账本查看近一年月度分组，点击三月，706.90 与 700 + 6.90 一致。日历点击 11 月 2 日进入 9.99 的单日汇总。核对分类、标签、更多及关键词查询。自然语言筛选用模拟模型响应。截图位于 e2e/artifacts/pages-*.png。未调用付费模型。

2026-12-19 · pnpm test:e2e 通过 auth、smoke、voice-tags、assistant、ledger，S1–S5 见 TEST-CATALOG。45 条历史流水验证分页和虚拟列表首尾滚动。后端 tsc 和 Jest 6 套 31 例通过，Vite 构建通过。前端应用级严格类型检查仍有 16 个既有诊断。真实模型对话未验证。

## 跨页面体验精修 · 2026-12-19
VERIFY 使用 agent-browser 在 320×640 与 1280×800 查看页面。核对日期、报表空结果与月度统计、分类和标签编辑取消，确认标签 ID 随明细请求发送。截图见 e2e/artifacts/fine-*.png，人工步骤见 [assistant.md](../../../../e2e/scenarios/assistant.md)。未覆盖真机键盘及全部次级弹窗。

TEST 通过 pnpm test:e2e 的 auth、smoke、voice-tags、assistant、ledger 五组回归。ledger.sh 新增日期完整性、快捷范围、空结果调整、分类搜索、菜单命中和编辑取消断言。U1–U5 见 TEST-CATALOG。Vite 生产构建成功，vue-tsc 应用检查仍有与本轮修改前一致的 16 项诊断。

按信息层级、操作路径、触达、响应式布局和反馈主观复评，首页 91、支出记录 92、日历 90、分析 92、分类 91、标签 91、更多 91。未做用户满意度调查。

## 前端类型修复
T1 应用严格检查由 16 项降为 0，tsconfig.node.json 检查通过。复用本地依赖的临时源码副本执行前端 build 和 type-check 成功，两份自动生成声明与工作区一致。
T2 agent-browser 核对支出记录、分析和分类页，无浏览器错误，两个 DEV 写入入口均拒绝 null。步骤见 [assistant.md](../../../../e2e/scenarios/assistant.md)。第一次运行时 Vite 刷新打断语音标签测试，重新执行 pnpm test:e2e 五组全部通过，包含 smoke.sh 虚拟滚动及 ledger.sh 报表下钻和分类菜单。

## 森林绿主题
G1、G2 使用 agent-browser 复核 390×844 各页及 1280×800 首页。模拟账单确认预算使用 79% 为薄荷绿、80% 为橙色。截图见 e2e/artifacts/green-*.png，复核路径见 [assistant.md](../../../../e2e/scenarios/assistant.md)。
前端严格类型检查及生产构建通过。smoke.sh 新增背景与 AI 配色断言，assistant.sh 原金额颜色断言更新后重跑 pnpm test:e2e 五组通过。未在真机验证 PWA 启动画面。

## AI 记账复审修复 · 2026-12-21
AC-6 至 AC-8 通过 assistant.sh 验证数量误识别、请求重试编号、离页取消和跨标签登录变化。assistantAmount.test.mjs 还覆盖日期、裸数字与多笔金额顺序。expenseCreate.test.ts 和 expenseStats.test.ts 覆盖 AC-7、AC-9。临时 MongoDB 中并发 20 次只新增一笔，跨家庭、手动创建、分页与分组金额核对通过。
AC-10 按[探索步骤](../../../../e2e/scenarios/assistant.md)检查 Actions。无本地配置的源码副本复用本机依赖，锁文件检查、后端 36 项、前端 3 项、临时版本更新和生产构建通过。两轮 pnpm test:e2e 五组均通过。未实际发布。离页取消不能回滚服务器已提交的请求。

## 助手单笔金额筛选
AC-11、AC-12 通过 assistant.test.ts、expenseStats.test.ts、assistant.sh 和 ledger.sh。临时 MongoDB 中 4999.99、5000、5000.01 三笔按超过、至少、不超过、小于、等于 5000 分别命中 1、2、2、1、1 笔，明细与统计一致。手机视口检查全部匹配明细与清除筛选，步骤见[助手场景](../../../../e2e/scenarios/assistant.md)。前后端构建、64 项单测、pnpm test:e2e 五组通过。模型输出使用固定数据，未连接生产账本。

## 查账条件与分析范围复核
AC-13 至 AC-15 由 queryPlan.test.ts、expenseStats.test.ts、assistant.sh、ledger.sh 覆盖。手机视口验证额外支出、金额与标签共同筛选，检查统计与明细请求、快捷追问和清除。临时 MongoDB 中加入不同家庭、年份、金额、标签、分类、支出类型及备注的干扰数据，按分类和按天均匹配 2 笔，改为日常后 1 笔，合计均与分页相符。步骤见[助手场景](../../../../e2e/scenarios/assistant.md)。前后端构建、105 项单测与五组 E2E 通过。模型采用固定输出，未调用生产服务。

## 可组合的家庭账本分析
AC-16 至 AC-20 已映射到 queryPlan.test.ts、expenseStats.test.ts、ledgerMath.test.mjs、assistant.sh、ledger.sh。覆盖过滤及排行、口径、两期下钻、追问和澄清。前后端构建通过，后端 133 项、前端 9 项测试通过。pnpm test:e2e 五组通过，补充支出页占比后再次运行 ledger 通过。手机视口和临时 MongoDB 验证见[助手场景](../../../../e2e/scenarios/assistant.md)。模型响应采用固定数据，未访问生产账本或发布。

## 查账提交前复审
AC-21 已归档。后端 141 项、前端 9 项及构建通过。暂存代码副本复用本机依赖后再次通过，未使用本地私有配置。临时 MongoDB 验证 8 组筛选及 2 组排行，另经 Axios、Express 控制器验证离散金额、严格比较、追问排除和千分位区间。五组 E2E 与历史流程复核见 [VERIFY-LOG](../../VERIFY-LOG.md)。未调用在线模型。
