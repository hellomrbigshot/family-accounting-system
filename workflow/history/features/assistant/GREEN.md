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

## 单笔排行识别修复
AC-22 由 queryPlan.test.ts 和 assistant.sh 覆盖。截图原句已在真实本地接口及隔离测试库中验证，12 笔中按金额降序展示前 10 笔，合计 750 元，明细与排行一致，其他家庭和跨年记录未混入。前后端构建、后端 152 项、前端 9 项、pnpm test:e2e 五组通过。明确的排行问题无需调用外部模型。

## 查账语义与结果交叉复核
AC-23 至 AC-26 的现行自动化覆盖见 ledger.test.ts、queryDates.test.ts、assistant.test.ts、ledger-plan.sh 和 assistant.sh。以下早期实验结果仅作历史记录，旧模型回放脚本和原始日志不随当前实现发布。日常小样本见[对照记录](../../../../backend/eval/daily-20261222/README.md)。

## 2026-12-22 查账 V2 · 确定性回归通过

- VERIFY 使用 agent-browser 手机模拟，固定模型计划，实际执行助手分月排行并切换按天，分析页同一查询成功，无横向溢出。历史脚本 30 项通过，0 失败，0 跳过，另有超预算展示 1 项条件不足。未实测真机麦克风。
- TEST 首轮中断于分类页，复跑发现旧排行断言仍依赖已退役的本地解析。保留旧统计契约断言，增加 V2 图表和链接检查。最终 pnpm test:e2e 五组通过。pnpm test:e2e ledger-plan 另行通过，固定模型输出，临时 MongoDB 隔离，D01–20 共 21 组。AC-27 至 AC-31 见 e2e/TEST-CATALOG.md。
- pnpm build、后端 Jest 9 套 174 项、前端 node --experimental-strip-types --test tests/*.test.mjs 9 项通过。
- 真实模型主批次 83/84 符合目标，1 次误拒。扩展题仍有误拒，不能据此宣称全部自然语言能力通过。原始样本及限制见 本地实测报告。
- 归档仅移出本轮 current 内容。工作区已有其他任务的 SPEC 和阶段记录，未全量重置。

## 2026-12-22 连续追问与独立保留题

- VERIFY 手机视口 agent-browser 在报表页模拟询问门槛，确认下一轮携带未决原文，实际执行成功后清除未决原文并保留成功计划。
- TEST 本轮 pnpm test:e2e 五组通过。后续仅调整后端校验和提示，最后运行 pnpm test:e2e ledger-plan、pnpm build、后端 184 项 Jest 和 57 轮离线模型回放通过。本轮前端 9 项测试通过。
- AC-32 至 AC-34 见 TEST-CATALOG。本地评测与勘误 区分 37 轮首次保留测试与 57 轮回归。暂未进行跨页面恢复和真机 ASR 验证。
- 归档仅移出本轮 current 内容，保留并行任务的工作流记录。

## 2026-12-22 多轮待澄清 AC-35 至 AC-37

- VERIFY 使用 agent-browser 在报表页连续补充，模拟执行失败并重试，检查成功后清理与取消后保留上次计划。
- TEST 默认 pnpm test:e2e 五组通过。另跑 dialogue 与 ledger-plan 通过。最后的后端调整后重跑 ledger-plan、192 项 Jest、类型检查、构建和原有 57 轮回放通过。前端 9 项通过。
- 本地长对话报告 含两批首次盲测及逐轮对照。246 轮最近录制离线复核一致，仍有 4 次误拒。确定性检查通过，真实识别尚有局限。保留其他任务的 current 内容。

## 2026-12-22 长对话泛化 AC-38、AC-39

- VERIFY 使用 agent-browser 在报表页先补充条件，再模拟执行失败和重试、取消。首次脚本等待超时，独立重跑通过，最终 ab errors 未显示错误。
- TEST 默认 pnpm test:e2e 五组通过。最后的后端调整后重新执行 ledger-plan、类型检查、201 项 Jest、构建、原有 57 轮和 246 轮离线核验通过。原有比例对话新增一次模型请求，单独重录三轮后验证。
- 本地盲测报告 记录两批首测 188/213 轮、12/30 组。新题最终 212/213 轮、29/30 组，旧题 60/60。最终 273 轮离线复现一致，仍有一次主指标错，未观察到选集错误或误拒。

## 2026-12-22 追问变更范围 AC-40、AC-41

- VERIFY 报表页先连续补充，再模拟执行错误、重试和取消。agent-browser 两次等候超时后，为各次请求分开设置拦截地址，独立重跑通过，ab errors 无输出。
- TEST 默认 pnpm test:e2e 五组通过。后续后端调整后 ledger-plan、212 个 Jest、类型检查、构建、57/246/273 轮历史离线回放通过。两类独立意图判断补录，当前月场景重录一条对话，历史预期未改。
- 本地首次盲测与回归报告 保留首版 39 次异常、第二批名额勘误和全部中间录制。首次跨版本 25/66 组通过，最新回归 63/66 组，9 次误拒仍待解决。确定性检查通过，首次盲测的总体提升尚未证实。

## 2026-12-22 暂缓执行 AC-42～45，语义验收未通过

- VERIFY 报表页 agent-browser 验证分轮补条件、失败重试、成功和取消后的引用。最初移动端操作曾未触发提交或取消，改用原生表单提交及按钮事件并核实待补充按钮消失，最终专项通过。
- TEST 默认 pnpm test:e2e 五组、ledger-plan、223 项 Jest、后端类型检查、构建和 57/246/273/498 轮历史回放通过。历史回放通过指结果与录制一致，保留已知失败。新增加的独立判断按完整输入补录。
- 本地实测报告 汇总三个锁定版。最终新题首遍 5/6 组、43/44 轮，三遍 14/18 组。原 9 次误拒消失，换题新增 2 次选账错误。严格检查未通过，不能标记为可发布。

## 家庭助手精简试验
前后端类型检查通过。backend 下 pnpm exec jest --runInBand 通过 12 套 229 项。simpleAssistant.test.ts 覆盖单次规划、切题、一次澄清、异常计划、转写、记账及清除条件。
pnpm test:e2e 默认五组通过。AC-46 快捷查询及独立筛选删除由 assistant.sh 和 simpleAssistant.test.ts 覆盖。AC-47 以控制器模拟响应检查调用上限。AC-48 由 assistant.sh 验证倒计时、超时回填及手动发送，voice-tags.sh 覆盖填表重录。历史多轮暂缓评测不作为本版验收。未测线上模型准确率和实际 Token 降幅。

## 家庭助手架构收敛
AC-49 与 AC-50 通过。backend 构建、类型检查及 Jest 11 套 193 项通过。ledger.test.ts 保留金额区间、条件增量和执行验证。simpleAssistant.test.ts 与 conversation.test.ts 检查单次规划、澄清快照、归属和有效期。退役多轮重试和等待放行用例。pnpm test:e2e 和 pnpm test:e2e dialogue 通过。未调用真实模型。

## 日常笔均追问
AC-51 通过。simpleAssistant.test.ts 检查日期、分类、笔均及调用次数。类型检查、Jest 194 项、pnpm test:e2e 通过。真实模型 6 轮 6 次调用全部通过，记录见 backend/eval/daily-20261222/average-recheck.json。

## 退役旧查询解析器
AC-52、AC-53 通过。后端构建、Jest 11 套 140 项、pnpm test:e2e 默认五组和 ledger-plan 的 21 个隔离数据库场景通过。删除旧解析专用断言，日期、金额、误写保护、引号备注、排名等测试转入 queryDates.test.ts、assistant.test.ts 和 ledger.test.ts。复用 average-recheck.json 的 6 轮真实模型响应离线验证，计划、账单和金额一致，无付费调用。

## 查账六项修复
AC-54 至 AC-59 已登记。ledger.test.ts 覆盖区间、日期、排名和基期，simpleAssistant.test.ts 覆盖不支持的意图和标签。前后端类型检查、Jest 149 项、pnpm test:e2e 默认五组、ledger-plan 与 ledger-refresh 通过。离线回放 6 轮既有响应，结果一致，本次未调用在线模型。

## 家庭助手合并前复审
AC-60 至 AC-62 由 ledger.test.ts 覆盖日期、比较和筛选清除及金额连接。AC-63 由 assistant.sh 覆盖录音期间互斥，AC-64 由 assistant.test.ts 覆盖明确消费和误记保护。

暂存区独立副本构建前后端成功，后端 Jest 157 项、前端 9 项及临时 MongoDB 的 ledger-plan 21 项通过。pnpm test:e2e 默认五组、ledger-refresh 和 dialogue 通过。
