# TEST — E2E 测试（agent-browser）

> 状态：✅ 完成

> 前置：VERIFY 阶段全部通过

## 测试环境

| 字段 | 内容 |
|------|------|
| 测试工具 | [agent-browser](https://agent-browser.dev/) |
| 脚本目录 | `e2e/scripts/` |
| AC 映射 | [`e2e/TEST-CATALOG.md`](../../e2e/TEST-CATALOG.md) |
| 运行命令 | `pnpm test:e2e` / `pnpm test:e2e auth` / `pnpm test:e2e smoke` |

## 本任务 AC 映射（必填）

| AC | 脚本 / 断言 | 类型 | 状态 |
|----|-------------|------|------|
| AC-1 DeepSeek ASR | 真实 API VERIFY | verify-only（外部付费 API） | ✅ |
| AC-2 表单回填 | `voice.test.ts` / `parseExpense.test.ts` + `voice-tags.sh` | automated | ✅ |
| AC-3 配置切换 | `.env.example` / 部署透传 | verify-only（配置类） | ✅ |

## 运行记录

| 运行时间 | 命令 | 结果 | 备注 |
|----------|------|------|------|
| 2026-12-04 | `pnpm --filter family-accounting-system-backend test -- --runInBand` | pass | 19 tests |
| 2026-12-04 | `pnpm test:e2e` | pass | auth + smoke + voice-tags |

## 结论

- [x] TEST-CATALOG 已更新
- [x] 至少 1 条 automated 断言已添加（沿用 voice-tags，解析单测路径已切 DeepSeek）
- [x] `pnpm test:e2e` 通过
- [x] 可进入 GREEN 阶段
