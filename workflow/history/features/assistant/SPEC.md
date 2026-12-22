# 家庭 AI 助手 · 2026-12-18
目标是减少确认步骤并允许按问题分析账本。
- AC-1 首页文字和语音支持多笔，明确小额直接记，高额、重复或金额不明需核对，保留手动入口。
- AC-2 回执支持逐笔撤销和金额纠错，失败保留已成功结果。
- AC-3 支持按日期、分类、关键词追问，按日/月/分类动态绘图，账本计算金额。
- AC-4 个人偏好可持久保存、修改、清除，按登录用户隔离。
- AC-5 首页自动总结本月消费并提示预算风险，无需后台推送。
范围不含无人值守写入、外部通知、自动扣费。沿用 DeepSeek 和现有账本 API。

### 实现记录
- backend/src/controllers/assistant.ts 与 routes/voice.ts 提供鉴权后的文本及音频意图解析，校验日期、分类及金额。模型没有写库权限。
- frontend/src/components/AccountingAssistant.vue 与 views/Home.vue 复用支出 API。一次最多十笔，合计满 1000 元、同日同类同额、未来日期或无法核对数字时要求确认。查询最多跨度 730 天。
- 偏好按房间号保存在当前浏览器，本月重复消费只生成建议。首页根据账本自动更新日、周、月汇总和预算提示。
- backend/src/controllers/assistant.test.ts、e2e/scripts/assistant.sh、e2e/run.sh 及 TEST-CATALOG.md 登记验证。

## 首页对话改版 · 2026-12-18
- UI-1 首页一体化预算与消费摘要，保留最近支出、预算设置和分类管理。
- UI-2 固定输入区和语音操作，收起原悬浮入口，保留手动录入与语音填表。
- UI-3 会话展示提问、图表和逐笔可操作回执，支持追问、结束和展开分析。
- UI-4 手机端无横向溢出，底栏不遮挡输入或最后一笔记录。
仅改前端与测试，不增加服务端存储或模型请求。

### 改版实现记录
Home.vue 与 AccountingAssistant.vue 组合预算、摘要、对话和最近流水，MainLayout.vue 预留输入栏空间。VoiceRecordButton.vue 改为菜单内语音填表按钮，main.css 清除原有首页悬浮样式。assistant.sh 与 voice-tags.sh 更新交互定位及检查。

## 首页细节打磨 · 2026-12-18
- P1 快捷提问跟随摘要滚动，已有对话隐藏通用提问；空闲底部仅输入与导航，输入或录音时提示自动入账。
- P2 首页流水金额、间距、日期及对话按钮统一视觉，其他页面保留原样。
- P3 移动端验证首页、查账、交互回执与偏好，沿用同组账单对比。
本次不改账本逻辑、数据结构或模型调用。

实现记录：AccountingAssistant.vue 调整提示、快捷问题、图表和回执。Home.vue 与 ExpenseListItem.vue 统一首页流水样式，补充 assistant.sh 场景。

## 账本全站改版 · 2026-12-18
- S1 历史记录按日分组，支持只读自然语言筛选、清除、分页及精确下钻。
- S2 分析页按问题分组、追问、展示峰值和占比，点击查看对应流水，保留传统图表。
- S3 首页与分析走房间隔离的服务端聚合，按分计算，不上传流水，不改 Schema。
- S4 日历消费热度、月内高消费标记、单日摘要与明细入口。
- S5 分类、标签、更多与导航统一视觉并保留编辑和登录能力。

### 实现记录
- backend/src/controllers/expense.ts 和 assistant.ts 增加聚合查询、只读查账及分页关键词查询。
- frontend/src/api/insights.ts、LedgerQuestion.vue、InsightChart.vue 在首页、分析、记录间复用查询和下钻条件。
- CalendarMonthPanel.vue 按非零消费日均值两倍标记偏高，至少三个消费日。日历点击保留明细跳转。
- Expenses、Reports、Calendar、Categories、More 和相关列表、布局采用账本页面样式。

## 跨页面体验精修 · 2026-12-19
- U1 小屏筛选与日历日期完整可见，缩短筛选步骤，支持快捷时间范围。
- U2 报表空结果能调整条件或回到记账，非空可下钻。
- U3 分类与标签去重且便于查找，保留管理动作。
- U4 首页、更多和底栏优化操作可达性，宽屏限制导航跨度，日历等利用多列。
- U5 手机、桌面预览与完整回归，逐页复评。仅调整前端及验证。

实现记录：DateRangeBar.vue、CalendarMonthRangeSearch.vue、Expenses.vue、Calendar.vue、CalendarMonthPanel.vue 和 Reports.vue 统一日期筛选和结果引导。CategoryList、TagList、CategoryForm、TagForm、Categories 增加搜索及菜单，Home、More、MainLayout、main.css 调整导航与布局。

## 前端类型修复
- T1 保留严格检查，应用项目 16 项诊断清零，构建通过。
- T2 保持虚拟列表、统计、分类和开发桥可用，浏览器核验并跑完整回归。

实现记录：修正 ExpenseListContent、CategoryAnalysis、VoiceRecordingOverlay、router、stores、api 和 e2e/handlers.ts 的类型。frontend/package.json 指定应用配置，.gitignore 放行两份前端自动声明供首次构建使用。

## 森林绿主题
- G1 全局和登录注册使用纯色浅灰绿背景，白色卡片，深绿主操作和薄荷绿选中态。
- G2 首页保留金额卡微渐变，AI 图标、图表、弹窗统一绿色，保留预警、错误和自定义颜色。浏览器验证及完整回归。

实现记录：frontend/tailwind.config.js 和 src/main.css 共用色板，MainLayout、登录注册、首页、支出、分析、日历、管理页与表单应用新颜色，index.html、public/manifest.json 和 vite.config.ts 同步主题。

## AI 记账复审修复
范围限于助手写入、支出查询与部署测试。不改变自动部署触发条件。
- AC-6 明确金额逐笔对应才自动记，数量、日期、重复使用数字需核对。
- AC-7 同一回执重试只保存一次，不影响手动创建及其他家庭。
- AC-8 会话变化或离开首页停止后续写入，旧请求不得借新身份重试。
- AC-9 多分类列表、分页合计和分组按相同 ObjectId 筛选，非法参数返回 400。
- AC-10 CI 构建部署前运行单测，E2E 留在本地。

实现记录见助手会话、金额工具及组件，支出接口、控制器及模型，登录状态、路由和 Axios 拦截器，部署工作流和对应回归脚本。

## 助手单笔金额筛选
- AC-11 “今年超过5000块的支出”按单笔严格大于 5000 筛选，再分组统计。识别常用比较词，不明确的复合金额条件需澄清，避免退回全量或误记账。
- AC-12 首页、报表、支出页展示实际金额条件。分组追问、明细下钻、分页保留条件，清除筛选可恢复。
范围仅限自然语言查账与现有单笔金额查询，不增加多区间或按分类合计筛选。

实现记录
- backend/src/utils/queryAmount.ts、controllers/assistant.ts 按原文核对单笔金额，保护追问条件并拒绝无法表达的组合。controllers/expense.ts 让统计与列表共用金额比较和校验。
- frontend/src/api/insights.ts、AccountingAssistant.vue、Expenses.vue、Reports.vue 传递并展示金额，支持查看全部匹配明细、分组下钻与清除。

## 查账条件与分析范围复核
- AC-13 本月、上月、今年、去年、近 N 天等常用日期和分组按提问核对。组合条件支持单分类、单标签、备注、仅额外、仅日常与单笔金额，统计与明细一致。
- AC-14 按天、排除额外等追问保留未修改条件，清除操作明确。新问题不沿用旧条件。
- AC-15 无法表达的组合、未落实的筛选与不明确标签给出说明。多分类、排除、排名和跨期比较的支持范围见 AC-16 至 AC-20。避免把查账误作新增，避免用首末非空日冒充完整趋势。
范围限助手、支出与分析的查账链路。不接入生产数据，不扩大到完整的多维报表。

实现记录
- backend/src/utils/queryPlan.ts 和 queryAmount.ts 核对日期、分组、条件、支出类型和追问。assistant.ts 限定可执行的查询字段，按当前家庭可用标签解析 ID，识别不了的请求要求澄清。
- frontend/src/api/insights.ts、AccountingAssistant.vue、InsightChart.vue、Expenses.vue 和 Reports.vue 统一传递筛选条件，显示标签、备注和支出类型。首页快捷追问直接调用统计，不重复解析。趋势只描述实际有数据的分组，不再把首末非空日差额当作趋势。

## 可组合的家庭账本分析
- AC-16 支持多分类与多标签、排除、备注、单笔金额区间或多区间组合；统计和下钻使用同一组条件。
- AC-17 支持单笔最大最小、金额 Top N、按分类金额或笔数排行及占比，点击能核对相应账单。
- AC-18 支持日、周、月、季、年趋势和每笔、每日、每月均值，展示口径并计入零消费周期。
- AC-19 支持同比、环比及两个指定时段的总额、差额、变化率与分类贡献。零基期不除零，两期都能核对。
- AC-20 首页、分析、支出查询与追问复用条件；歧义或未支持组合给出说明。只读计算、家庭隔离、金额按分、模型不接收账单。
范围不含生产发布、收入与预算预测、自动推断真实消费原因。

实现记录
- 后端 assistant.ts、queryPlan.ts、analysisPlan.ts、queryScope.ts、queryAmount.ts 校验模型输出并核对文字条件。expenseFilters.ts 与 expense.ts 统一筛选、分页及按分聚合，单笔排名先筛选后排序。
- 前端 queryFilters.ts、insights.ts、ledgerMath.ts 复用条件和计算。AccountingAssistant.vue、InsightChart.vue、ExpenseAnswer.vue、LedgerRows.vue、Reports.vue、Expenses.vue 共用分析结果及明细链接。
- 日均与月均按选中日期覆盖的自然日、自然月计数。周一为周首。本月和上月默认按相同进度比较，基期为零不算变化率。指定分类占比使用其他条件不变的全部可选分类作分母。

## 查账提交前复审
- AC-21 追问排除备注、改变分类或清空条件时，正确保留或重置筛选。多个离散金额不能扩成连续范围，千分位区间不能漏项。明确的分类占比和指定月份对比不得退化为错误汇总。
- 查账比较词也用于新增校验，模型误判时不创建支出。更新历史报表检查入口，核对自定义标签色。
- 实现记录涉及 queryPlan、queryScope、analysisPlan、queryAmount、assistant 控制器、queryFilters 与对应测试。

## 单笔排行识别修复
- AC-22 “今年消费最大的10笔记录。”及等价的中文数字、空格、最小金额提问直接查账。按年初至今天查询，金额降序或升序，限制 1 至 100 笔，笔数不作为金额。明确的单笔排行无需分组字段。复合筛选不能被简化成全账本排行。

实现记录
- assistant.ts 在语音转写或文本校验后，使用 queryPlan.ts 完整匹配常用时段与明确的单笔排行，匹配成功直接返回只读查询。其余问题沿用原解析流程。
- analysisPlan.ts 统一处理全角数字、空格与单笔排序，不依赖聚合分组。LedgerRows.vue 在首页默认显示前十笔。

## 查账语义与结果交叉复核
- AC-23 总额、笔数、均值、占比、时间趋势、排行与跨期比较在分组缺省时按问题选择维度，完整的常见查询可本地解析。
- AC-24 中文及阿拉伯数字的日期、金额和笔数按上下文区分，非法日期和不支持的组合不得返回误导性汇总。
- AC-25 追问保留有效筛选，切换指标、范围或取消对比时丢弃已失效字段。不能忽略未识别的商户或混淆分类与单笔排行。
- AC-26 用已知数据复核解析到数据库、前端展示与明细链路，保护记账意图，按场景验证，不调用生产服务。

## 2026-12-22 查账 V2

AC-23 至 AC-26 的自由文本本地解析已由单次规划替代。固定报表入口继续本地执行。AC-35 至 AC-45 记录已退役的实验，现行要求见 AC-46 起。

- AC-27 自然语言通过版本化计划表达范围、运算和排序，结构或来源冲突时停止执行。
- AC-28 仅应用追问增量，保留未修改字段。新查询重置，失败保留上次成功计划。
- AC-29 授权后按分计算，支持布尔条件、离散日期、周末、分区排名、双榜、合计后过滤、分母和比较。核对 D01–20 的选集和明细。
- AC-30 只读入口不返回写操作。非法历史、异常模型响应和过期明细引用不能放宽查询或导致写入。
- AC-31 文字、转写、报表和支出记录共用模型规划与执行口径，显示实际筛选和明细范围。

实现记录见 backend/src/services/ledger 下的 planner、plan、engine、details，controllers/assistant.ts 与 ledger.ts，utils/expenseFilters.ts 以及 frontend/src/api/ledger.ts、insights.ts、queryFilters.ts 和对应入口。ASR、授权和写账接口继续沿用。实验结果与限制见同目录 GREEN.md。

## 2026-12-22 误拒与语义泛化
- AC-32 预先冻结题本和合成账本，分开报告首次保留测试和重复回归。检查明细 ID、候选集合、分母和排序。
- AC-33 多轮查询能增删分类、切换标签交并、调整排名和占比；待确认原文与上次成功计划分开存放。
- AC-34 拦截边界解释冲突和无依据的复合条件清除，回归已有查询与只读行为。

实现记录涉及 ledger/plan.ts、calendar.ts、engine.ts、planner.ts、assistant 控制器、insights.ts、AccountingAssistant.vue、LedgerQuestion.vue 和 backend/eval/blind。

## 2026-12-22 多轮待澄清与长对话
- AC-35 保留连续用户补充、系统澄清和最近成功计划，跨话题不串条件。超限、异常和取消安全处理。
- AC-36 两入口在执行成功后推进历史，待澄清禁止误写，允许显式放弃。
- AC-37 冻结独立合成账本、长对话及预期，每组 5–10 轮。真实模型逐组独立重复三次，检查命中 ID、金额、误拒、提前执行和错误延续。

实现记录涉及 ledger/conversation.ts、planner.ts、plan.ts、engine.ts、assistant 控制器、AccountingAssistant.vue、LedgerQuestion.vue、e2e/scripts/dialogue.sh 及 backend/eval/dialogue。

## 2026-12-22 长对话语义泛化与误拒
- AC-38 对有可靠前文的追问区分必要澄清和重复确认，保留原始条件、语义复核和只读边界。
- AC-39 独立冻结新长对话，真实模型重复三次，首测按轮和整组统计，核对选集、金额、候选集及错误执行。旧题另计。

实现记录涉及 ledger/planner.ts、plan.ts、ledger.test.ts、eval/dialogue/run.cjs、eval/generalization 和 eval/blind/check.cjs。

## 2026-12-22 追问变更范围与整组通过率
- AC-40 把追问允许修改的条件和输出指标与候选计划分开核对，无依据不得覆盖；切题、未完成条件与复杂逻辑不得强行合并。
- AC-41 冻结独立长对话及对应账本，同题前后各运行三次真实模型，运行结束前不查看输出，按整组、逐轮、误拒和静默错查分别计分。

实现记录涉及 ledger/continuity.ts、conversation.ts、planner.ts、plan.ts、engine.ts、assistant 控制器、queryLanguage.ts、dialogue.sh 及 backend/eval/continuity。

## 2026-12-22 暂缓执行与统计意图
- AC-42 暂缓和预期统计方式分开保存，分轮补齐条件前不执行。更正指标、另开问题、取消或过期后不继承失效意图。任何恢复都须通过条件校验和语义审核。
- AC-43 先验证上轮 9 次误拒所在题组，锁定应用和评测运行器后再创建长对话。真实模型同版本重复三遍，逐轮检查账单、金额、统计口径、提前执行及整组通过率。区分首测和已知题回归。
- AC-44 首版锁定盲测暴露的误拒与静默错查单列报告。另版核实撤销维度的原话、支持等价的排名清除操作、区分暂缓和更正。再次锁定后独立出题和核算三遍，首版分数不得覆盖。
- AC-45 两版同题对照出现静默错误上升，保留全部录制。独立检查边界变换、草稿目标与重启冲突、澄清后引入的备注，重新冻结并单列安全复测。

实现记录涉及 assistant 控制器、ledger 的 conversation、planner、plan、单元测试、dialogue 浏览器脚本和 backend/eval/resumption。最后一版仍有验收失败，见 GREEN 记录。

## 家庭助手精简试验
保留权限、计算引擎和旧版离线回归，不做付费评测。新版交互取代多轮暂缓。
- AC-46 三个首页快捷查询和可独立清除的筛选直接查账。
- AC-47 助手每轮最多一次文本模型调用，只传上次成功计划，最多补充一次，失败提示重述，不等待授权。
- AC-48 录音统一限 30 秒，最后 5 秒倒计时，超时需核对，短录音不上传。

实现记录涉及 assistant.ts、simplePlanner.ts、ledger.ts、AccountingAssistant.vue、useVoiceRecorder.ts、useVoiceExpenseRecording.ts、VoiceRecordButton.vue、ExpenseForm.vue 和 VoiceRecordingOverlay.vue。旧 planner 仅供旧版离线对照，默认控制器改走单次规划。上限针对应用录音，ASR 单独计算。

## 家庭助手架构收敛
- AC-49 仅保留单次规划器，移除独立复核、多轮草稿、语义重试和校验绕过参数，保留计划校验、计算和权限隔离。
- AC-50 澄清仅保存一次原问题、提示和成功计划。按用户和家庭隔离，15 分钟过期，第二次仍不明确时要求重述。失败重试不延长上下文。
不改历史评测数据，不调用在线模型。

实现记录：assistant.ts 统一加载成功计划，ledger/planner.ts 统一处理写入和查询意图，conversation.ts 保存单次澄清，plan.ts 取消复核绕过参数。移除 continuity 和并行的 simplePlanner 实现。替代旧版多轮暂缓及独立语义审核。

## 日常笔均追问
- AC-51 在本月餐饮 → 上个月 → 平均每笔多少钱的流程中，保留上个月与餐饮筛选，114 元三笔得到笔均 38 元，每轮至多调用一次模型。原交通金额与笔数追问保持有效。仅验证这两组真实短对话。
实现记录：ledger/planner.ts 细化指标名称与追问示例，沿用原有编译和执行路径。

## 退役旧查询解析器
- AC-52 删除旧文本直查、平铺查询解析与废弃的条件合并逻辑，助手查询只走 ledger/planner 和 compile。保留快捷查询、报表和历史筛选上下文。
- AC-53 复用日期校验，保持有效时间范围、明确金额边界、阻止问题被误写入账本、家庭范围及排名校验。迁移仍有价值的旧测试。
不改模型提示词、调用次数、数据库及用户账本。仅离线验证。

接替早期的旧解析单测保留约定。移除 utils/queryPlan、analysisPlan、queryScope 和仅用于旧复核的 engine.explain。日期校验归入 queryDates，queryAmount 仅提取明确阈值，plan 校验千分位区间。assistant 只校验写入与澄清，结构化查询由 planner 调用 compile 校验。

## 查账六项修复
仅使用确定性校验和已编译查询，不增加模型调用或新架构。
- AC-54 拦截金额漏端点、错误开闭边界和区间错用并集。
- AC-55 明确日期、年度和单笔排行的数量及方向不得静默查错。
- AC-56 收入、余额、剩余预算等不支持的问题零模型调用直接说明。
- AC-57 标签页查账继承本家庭标签，拒绝失效或不匹配的标识。
- AC-58 支出页新增、编辑、删除和手动刷新后重算当前计划与明细，失败不保留误导性旧统计。
- AC-59 七天环比取前七天，保留月度同期进度。

实现记录涉及 assistant 控制器、ledger/plan.ts、calendar.ts、queryAmount.ts、Expenses.vue 和 api/ledger.ts。使用当前家庭的标签目录解析入口 ID，刷新仅重新执行计划，不重新解析文本。

## 合并前复审
- AC-60 保留周内单日和年度子区间，明确本周环比按上周相同进度计算。
- AC-61 清除占比依赖的最后一项筛选或范围分类后恢复普通统计。
- AC-62 区分分类与金额之间的逻辑连接，支持分类内的金额并集，保持金额边界校验。
- AC-63 录音时禁用并发操作，结束后可正常发送，超时仅回填。
- AC-64 带星期或余额宝支付方式的明确消费可新增，保留查询防误记校验。

实现记录涉及 ledger/plan.ts、queryAmount.ts、queryLanguage.ts、assistant.ts 与 AccountingAssistant.vue，沿用既有计划和请求状态。
