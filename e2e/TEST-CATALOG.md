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
