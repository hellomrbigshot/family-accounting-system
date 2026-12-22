# 历史功能 VERIFY 记录

| 字段 | 内容 |
|------|------|
| 执行时间 | 2026-06-10 13:59:10 +0800 |
| 工具 | agent-browser + DEV E2E bridge |
| 脚本 | `e2e/scripts/verify-history.sh` |

## 汇总

- 通过：**29**
- 失败：**0**
- 跳过：**0**
- 条件/部分：**2**

### 通过
- auth AC-2 错误密码停留登录页
- auth AC-3 注册成功
- auth AC-1 登录成功
- home AC-1 本月总览
- home AC-3 最近支出
- home AC-4 快捷入口
- budget AC-1 打开预算弹窗
- budget AC-2 保存预算
- expenses AC-1 列表入口
- expenses AC-2 新增支出
- expenses AC-4 搜索
- expenses AC-5/6 日期 query
- expenses AC-3 编辑
- expenses AC-3 删除
- filters AC-1 创建筛选器
- filters AC-2 应用筛选器
- filters AC-3 清除筛选
- calendar AC-1 日历页
- calendar AC-2 跳转支出列表
- categories AC-2 新建
- categories AC-2 编辑
- categories AC-2 删除
- tags AC-1 普通标签
- tags AC-2 限时标签
- tags AC-3 归档标签
- reports AC-2 图表/统计区域
- pwa AC-1 安装提示
- pwa AC-2 更新提示
- auth AC-4 退出登录

### 条件/部分
- home AC-2 超预算展示（当月未超预算，条件未满足）
- reports AC-3 加载态（加载过快，未捕获骨架屏）

## 说明

- 复杂流程通过 `window.__FAS_E2E__`（仅 DEV，handler 见 `frontend/src/e2e/handlers.ts`）走 store/API。
- 原 9 项跳过 AC 已纳入本脚本。

## Issue #40（2026-06-12）

| 字段 | 内容 |
|------|------|
| 工具 | cursor-ide-browser + CDP |
| 文档 | [expenses/SPEC.md](features/expenses/SPEC.md) · [expenses/GREEN.md](features/expenses/GREEN.md) |
| TEST | `pnpm test:e2e` pass |

### 通过
- expenses AC-7 默认列表显示笔数（`总计: ¥82.27 · 8 笔`）
- expenses AC-7 搜索后笔数同步（`E2E限时` → 1 笔）
- expenses AC-7 筛选器应用后笔数同步（「大额支出」→ 0 笔）

## 2026-11-02：移动端支出长列表滚动

分支 `codex/fix-mobile-list-scroll`。agent-browser iPhone 15，现有 44 条记录：
修复前 main.scrollTop=1200，虚拟行仍停在 0–10；修复后监听实际 main，末条索引 43 可见并显示「已显示全部」，回顶部恢复首条。底部导航 bottom=852 与视口一致，window.scrollY=0。
320×568 与 740×360 均可滚到末条并回顶。搜索 E2E 得 8 条可完整滚动，清空后恢复 44 条分页。无浏览器错误；截图 `e2e/artifacts/mobile-scroll-top.png`（忽略目录）。
`pnpm build`、`pnpm test:e2e` 通过；新增滚动断言在现有数据上通过，包括无重复页请求检查。

## 2026-11-02：2,003 条真实数据大规模回归（AC-12）

独立临时房间通过真实 API 创建 2,003 条长短备注混合支出，各 12.50。agent-browser 使用真实登录页，未使用 mock/bridge。393×852 连续滚动 400 步、320×568 连续滚动 622 步，均捕获第 1–101 页，2,003 个唯一 ID，无缺页/重复页/重复记录，尾页 3 条，summary 始终为 2,003 笔 / 25,037.50。最大 DOM 行数分别 21/18，无可见空白；末条、返回首条、底部导航均通过。

初次大数据运行捕获 ResizeObserver 循环通知错误；已将虚拟器测量及自有尺寸观察更新调度到动画帧，再完整重跑后两种尺寸错误数均为 0。横屏 740×360 末条、搜索 2,003 条后五个位置跳转、清空恢复第 1 页 20 条均通过。

finally 清理全部 2,003 条支出和测试房间。报告/JSON/截图/临时脚本保存在忽略目录 `e2e/artifacts/large-list-*`。浏览器模拟验证，无实体设备或 FPS 测量。

## 2026-11-02 发版前历史功能验证

### 全量历史功能验证

| 字段 | 内容 |
|------|------|
| 执行时间 | 2026-11-02 20:07:07 +0800 |
| 工具 | agent-browser + DEV E2E bridge |
| 脚本 | `e2e/scripts/verify-history.sh` |

## 汇总

- 通过：**29**
- 失败：**0**
- 跳过：**0**
- 条件/部分：**2**

### 通过
- auth AC-2 错误密码停留登录页
- auth AC-3 注册成功
- auth AC-1 登录成功
- home AC-1 本月总览
- home AC-3 最近支出
- home AC-4 快捷入口
- budget AC-1 打开预算弹窗
- budget AC-2 保存预算
- expenses AC-1 列表入口
- expenses AC-2 新增支出
- expenses AC-4 搜索
- expenses AC-5/6 日期 query
- expenses AC-3 编辑
- expenses AC-3 删除
- filters AC-1 创建筛选器
- filters AC-2 应用筛选器
- filters AC-3 清除筛选
- calendar AC-1 日历页
- calendar AC-2 跳转支出列表
- categories AC-2 新建
- categories AC-2 编辑
- categories AC-2 删除
- tags AC-1 普通标签
- tags AC-2 限时标签
- tags AC-3 归档标签
- reports AC-2 图表/统计区域
- pwa AC-1 安装提示
- pwa AC-2 更新提示
- auth AC-4 退出登录

### 条件/部分
- home AC-2 超预算展示（当月未超预算，条件未满足）
- reports AC-3 加载态（加载过快，未捕获骨架屏）

## 说明

- 复杂流程通过 `window.__FAS_E2E__`（仅 DEV，handler 见 `frontend/src/e2e/handlers.ts`）走 store/API。
- 原 9 项跳过 AC 已纳入本脚本。

## 2026-11-09：语音 ASR 与标签自动匹配

- 工具：agent-browser，iPhone 15，localhost:5180；真实 StepFun API 使用本轮授权 Key，未修改本地私有配置。
- 模型：当前 Key 在 Step Plan 下 2.5 ASR 200、3 ASR Max 404；普通 /v1 因额度不足 402。保留 2.5 ASR。
- 合成中文录音成功转写「今天买了一杯拿铁，花了 18 块钱」。真实语义解析识别咖啡奶茶、高速费，未将高速费错归停车费。
- 用户明确授权的正式 8 个候选，9 个场景全部通过：茶百道/库迪→奶茶咖啡；停车→停车费；高速过路费→空；北京/新疆旅游期间饮品→旅游标签+奶茶咖啡；婚礼用品→备婚消费；赡养→赡养费；送礼→送礼。茶百道/库迪用原 1024 上限及按今天过滤的 4 个候选也通过。
- 原始库字段：全库 14 条、配置测试房间 1 条缺 archived，修复 archived:false 查询后兼容缺字段数据。正式标签的 8 个 ID 不在本地库，未确认正式库字段；接口默认值不能证明 BSON 存在字段。
- 复杂历史日期在 1024 上限时实测 finish_reason=length/content 空；4096 时完整解析日期及五一旅游。增加截断检测。
- 浏览器：首次自动选中、重录替换、手动取消均通过，无页面 JS 错误；截图 e2e/artifacts/voice-tags.png。麦克风与语音接口使用合成响应，不创建账单。
- 回归：后端 4 suites / 19 tests 与 pnpm build 通过。完整 E2E 结果见 voice/GREEN。
- 正式授权列表的合成录音补测：茶百道消费十元→ASR「茶百道消费 10 元」→奶茶咖啡；库迪消费十元→ASR「库迪消费 10 元」→奶茶咖啡；两次金额与原标签 ID 正确。

## 2026-12-21 查账筛选与分析页复审

- 独立 MongoDB 测试账本，agent-browser 手机视口。pnpm test:e2e 五组通过。复核离散金额及明细链接，柱状图、环图和标签自定义颜色通过。
- 历史流程首轮更新弹窗检查失败。修正报表入口、加载态观察时机和首页预算检查位置，重跑 31 项通过，0 失败、0 跳过。该轮需补点关闭安装提示，随后将脚本改为点击并确认弹窗消失，独立连续复跑安装和更新提示三轮均通过。
- 模型响应采用固定样例，未连接真实模型或生产账本。未验证 Android 系统手势条。

## 2026-12-22 查账改造历史回归

| 字段 | 内容 |
|------|------|
| 执行时间 | 2026-12-22 00:27:20 +0800 |
| 工具 | agent-browser + DEV E2E bridge |
| 脚本 | `e2e/scripts/verify-history.sh` |

## 汇总

- 通过：**30**
- 失败：**0**
- 跳过：**0**
- 条件/部分：**1**

### 通过
- auth AC-2 错误密码停留登录页
- auth AC-3 注册成功
- auth AC-1 登录成功
- home AC-1 本月总览
- home AC-3 最近支出
- home AC-4 快捷入口
- budget AC-1 打开预算弹窗
- budget AC-2 保存预算
- expenses AC-1 列表入口
- expenses AC-2 新增支出
- expenses AC-4 搜索
- expenses AC-5/6 日期 query
- expenses AC-3 编辑
- expenses AC-3 删除
- filters AC-1 创建筛选器
- filters AC-2 应用筛选器
- filters AC-3 清除筛选
- calendar AC-1 日历页
- calendar AC-2 跳转支出列表
- categories AC-2 新建
- categories AC-2 编辑
- categories AC-2 删除
- tags AC-1 普通标签
- tags AC-2 限时标签
- tags AC-3 归档标签
- reports AC-3 加载态
- reports AC-2 图表/统计区域
- pwa AC-1 安装提示
- pwa AC-2 更新提示
- auth AC-4 退出登录

### 条件/部分
- home AC-2 超预算展示（当月未超预算，条件未满足）

## 说明

- 复杂流程通过 `window.__FAS_E2E__`（仅 DEV，handler 见 `frontend/src/e2e/handlers.ts`）走 store/API。
- 原 9 项跳过 AC 已纳入本脚本。

## 2026-12-22 查账暂缓执行与恢复

agent-browser 报表页连续追问，观察模型澄清的两次引用、模拟查询失败、携同一引用重试、成功后清理以及主动取消。初次出现等待超时和取消未生效，查看实际请求后改用原生表单提交和按钮点击，验证取消按钮消失。重跑 dialogue 和默认五组 E2E 通过。真实模型及已知语义失败详见 backend/eval/resumption/README.md。

## 家庭助手精简试验
agent-browser 模拟 iPhone 15。首页半年趋势直接请求 stats，按月返回 200，显示当月及之前五个月，无助手解析请求。模拟麦克风录制出现“剩余 4 秒”，到时自动停止，模拟转写“午饭28元”回填输入框。未见页面错误。未验证真实麦克风与在线模型。

## 家庭助手架构收敛
agent-browser 首页半年趋势按月查询成功，无页面报错。报表单次补充后仍有歧义时要求重述，执行失败重试及取消通过。独立临时 MongoDB、后端和前端执行 verify-history.sh，30 通过，0 失败，0 跳过。另有首页超预算展示因当月未超预算未触发。

## 日常笔均追问
agent-browser 回放真实规划结果与模拟账本，首页按本月餐饮、上个月、平均每笔依次显示 181.50 元、114 元、38 元。末轮显示 11 月餐饮 114 元除以 3 笔，未见页面错误。

## 退役旧查询解析器
agent-browser 模拟移动端，首页半年趋势返回 200，按月展示当月和前五个月，无页面异常。独立临时数据库运行 verify-history.sh，30 通过，0 失败，0 跳过。首页超预算展示另因账本未超预算未触发。

## 查账六项修复
agent-browser 在标签入口使用模拟账单和接口验证，编辑、删除后总计与统计分别显示 100、50、0 元，明细使用三次查询各自返回的 ID，助手只请求一次。未操作真实账单。

## 家庭助手合并前复审
agent-browser 手机视口查看首页半年趋势。统计接口返回 200，月份范围和逐月明细一致，无脚本错误。默认 E2E 覆盖录音中禁用回执和结束对话、倒计时仅回填、手动发送。ledger-refresh 检查编辑和删除后汇总与明细同步。dialogue 检查补充、失败重试、完成清理和取消。隔离环境执行 verify-history.sh 通过 30 项，失败 0 项。首页超预算提示未触发。使用模拟麦克风和固定响应，未调用在线模型。
