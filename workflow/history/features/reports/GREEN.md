# GREEN — [追溯] 报表

> 状态：full-green

| 检查项 | 状态 | 备注 |
|--------|------|------|
| 功能已实现 | ✅ | 日期查询、图表、加载态 |
| 追溯 SPEC | ✅ | [SPEC.md](./SPEC.md) |
| VERIFY 场景 | ✅ | [reports.md](../../../e2e/scenarios/reports.md) |
| 稳定 E2E | ✅ | `e2e/scripts/smoke.sh`（报表页段） |
| workflow 文档完整 | ✅ | |

## 稳定 E2E 映射

| AC | 覆盖方式 |
|----|----------|
| AC-1 日期查询（入口） | `smoke.sh` 断言「支出分析」 |

## VERIFY-only

| AC | 说明 |
|----|------|
| AC-2 图表 | 见 `reports.md` |
| AC-3 加载态 | 见 `reports.md` |

## 结论

- [x] **full-green** — 追溯补档完成

## 分析页配色统一
AC-4 已登记至 TEST-CATALOG.md。pnpm build 与 pnpm test:e2e 五组通过，ledger.sh 检查两档趋势柱颜色和分类图例跨图一致性。[手机视口验证](../../../../e2e/scenarios/reports.md)覆盖日、周、月和页面底色。样例只有一个月，月图仅显示最高柱。未验证安卓真机系统栏。
