# GREEN — [追溯] PWA

> 状态：full-green

| 检查项 | 状态 | 备注 |
|--------|------|------|
| 功能已实现 | ✅ | 安装提示、更新提示 |
| 追溯 SPEC | ✅ | [SPEC.md](./SPEC.md) |
| VERIFY 场景 | ✅ | [pwa.md](../../../e2e/scenarios/pwa.md) |
| 稳定 E2E | ⬜ | 依赖浏览器 PWA / SW 环境，不纳入 `pnpm test:e2e` |
| workflow 文档完整 | ✅ | |

## 稳定 E2E 映射

| AC | 覆盖方式 |
|----|----------|
| — | 无稳定脚本覆盖 |

## 手动 VERIFY-only（永久）

| AC | 说明 |
|----|------|
| AC-1 安装提示 | 见 `pwa.md`；需支持 `beforeinstallprompt` 且未安装 |
| AC-2 更新提示 | 见 `pwa.md`；需部署新版本触发 SW 更新 |

改 PWA 相关代码时，按 `pwa.md` 在目标浏览器中手动 VERIFY。

## 结论

- [x] **full-green** — 追溯补档完成（手动 VERIFY-only，稳定 E2E 豁免）

## 主题按钮和安装资源
B1、B2 通过 pnpm test:e2e 五组回归，auth.sh 与 ab_logout 校验登录、退出、确认配色以及清单和安装图标。前端构建、严格类型检查及新旧 sw.js 语法检查通过。
agent-browser 390×844 查看登录、注册、退出、离线页和 DEV 模拟安装更新提示，截图见 e2e/artifacts/brand-*.png。独立本地生产预览验证 Service Worker 已激活，缓存包含清单、图标与离线页。真机裁切和已安装客户端升级仍需按 [pwa.md](../../../../e2e/scenarios/pwa.md) 验证。
更新提示补测：当前版本 0.0.53 和 DEV 模拟目标 9.9.9-e2e 显示正确，生产预览不再请求 /src/version.json，Service Worker 激活且图标缓存检查通过。助手快捷查询有一次等待超时，未改代码重跑完整五组通过。

## PWA 确认更新
U1–U4 的手动步骤见 [pwa.md](../../../../e2e/scenarios/pwa.md)。独立同源生产包 0.0.53 → 0.0.54，agent-browser 观察到 waiting、前台触发、当日暂缓、模拟次日提示和确认后 reload，截图 e2e/artifacts/pwa-waiting.png。DEV 桥模拟草稿、录音延迟、更多重开。独立 Chrome 移动模拟下触控确认和暂缓，最新、离线、手动下载、重新查看及直接调用 30 分钟定时回调均通过。未做真机安装及半小时实等。
前端应用及配置类型检查、两个生产构建、pnpm test:e2e 五组通过。smoke.sh 新增版本及开发环境检查入口断言。

## 家庭账本图标定稿
I1、I2 的 auth.sh 断言和视觉复核见 TEST-CATALOG 及 [pwa.md](../../../../e2e/scenarios/pwa.md)。agent-browser 复核登录、注册、离线页、安装和更新提示，截图 e2e/artifacts/house-*.png。生产预览在 Chrome 移动模拟断网后解码所有 8 个图标入口。可遮罩前景半径 197.8px，小于 204.8px。未验证真机已有快捷方式的缓存更新。应用与配置类型检查、生产构建、pnpm test:e2e 五组通过。
