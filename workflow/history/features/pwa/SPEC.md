# SPEC — 验收标准 [追溯]

> source: retroactive | 全局 PWA

## 验收标准

### AC-1：安装提示

- **Given**：浏览器支持 PWA 且未安装
- **When**：满足展示条件
- **Then**：出现安装引导组件，用户可 dismiss

### AC-2：更新提示

- **Given**：Service Worker 有新版本
- **When**：检测到更新
- **Then**：提示用户刷新应用

## 实现记录

`PWAInstallPrompt.vue` `PWAUpdatePrompt.vue` `vite-plugin-pwa`

## 备注

E2E 依赖浏览器 PWA 环境，可标记为手动 VERIFY 或 skip。

## 主题按钮和 PWA
- B1 登录、注册、退出、确认及安装更新使用森林绿，删除危险操作保留警示。
- B2 浏览器、桌面、离线页和登录注册共用图形标识，安装清单唯一且资源可加载，校验生产包图标与服务工作线程。

实现记录：前端 Login、Register、More、PWAInstallPrompt、PWAUpdatePrompt、FilterManager、ExpenseForm、TagForm、main.css 统一操作样式。index.html 与 vite.config.ts 共用 public/manifest.json。public/favicon.svg 为图形源，派生多尺寸 ICO、PNG 和 Apple 图标。同步 offline.html 与旧版 sw.js。
- B2 补充：更新提示从构建产物读取当前版本。没有可靠的新版本号时隐藏目标版本号，避免请求未部署的 /src/version.json。

## PWA 确认更新
- U1 首次安装无升级提示。新版静默下载并等待，点击立即更新才激活并刷新当前页，不影响离线缓存。
- U2 启动、返回前台、前台每 30 分钟检查。更多页显示版本并支持手动检查，处理离线、失败和无新版。
- U3 稍后更新当天内不自动打扰，可手动唤起。录音、填写表单、待确认账单期间延后提示。
- U4 开发环境覆盖交互，两个本地生产版本实测等待和切换。

实现记录：vite.config.ts 配置等待激活并生成 pwa-version.js。usePwaUpdate.ts 注册 SW，监听前台、联网和计时事件，通过消息读取等待版本。PWAUpdatePrompt.vue 负责确认和延后，More.vue 提供手动入口，AccountingAssistant.vue、LedgerQuestion.vue 标识输入状态。
关闭全部受控页面后浏览器仍可自行激活。使用旧逻辑的客户端需先加载本次发布，之后升级才能使用新提示。

## 家庭账本图标定稿
- I1 采用第二方案白色房屋轮廓与薄荷绿人民币符号，替换浏览器、iOS、PWA、历史 JPEG 及站内品牌图标。保留 AI 功能星标。
- I2 校验遮罩安全区、小尺寸、安装清单、离线缓存与登录等界面。

实现记录：public/favicon.svg 作为定稿源文件，导出多尺寸 ICO、Apple、普通与可遮罩 PNG 和历史 JPEG。同步 index.html、manifest.json、offline.html、sw.js、vite.config.ts、Login、Register 和 PWA 两个提示组件的图标版本与离线缓存。
