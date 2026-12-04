# SPEC — 验收标准

> 状态：🔄 进行中

## 基本信息

| 字段 | 内容 |
|------|------|
| 任务名称 | 语音记账改用 DeepSeek ASR + 文本解析 |
| 类型 | feature |
| 关联 Issue | |
| 创建日期 | 2026-12-04 |
| 负责人 | |

## 背景与目标

阶跃 Step Plan 额度不足。将语音记账链路（ASR 转写 + 字段解析）切到 DeepSeek 官方 API：预充值按量计费，同一 Key 覆盖识别与表单填充。

## 范围

### 包含

- DeepSeek `/v1/tools/asr` 转写录音
- DeepSeek `deepseek-flash` 解析金额、分类、日期、标签并回填表单
- 本地环境变量、部署透传与单测路径切换
- 用真实 Key 验证「语音 → 文字 → 表单」

### 不包含

- 保留 StepFun 双供应商热切换
- 修改标签语义规则、分类模型或表单 UI

## 验收标准

### AC-1：DeepSeek ASR 可转写短中文记账语音

- **Given**：已配置 `DEEPSEEK_API_KEY`，音频为 16kHz 16bit 单声道 WAV
- **When**：调用语音记账 ASR
- **Then**：返回中文转写文本，金额相关用语可识别（如「十八」或「18」）

### AC-2：转写结果能解析并填入支出表单字段

- **Given**：ASR 文本为一句完整记账（金额 + 消费内容）
- **When**：后端解析并返回给前端
- **Then**：金额、分类、日期、描述可用于表单回填；标签仍从可用列表匹配

### AC-3：配置切换后不再依赖 StepFun

- **Given**：本地 / 部署环境只配 DeepSeek
- **When**：启动后端并发起语音记账
- **Then**：请求打到 `api.deepseek.com`，未配置 StepFun 也能工作

## 技术说明

- ASR：`POST https://api.deepseek.com/v1/tools/asr`，multipart `file`，仅 WAV / Ogg Opus
- Chat：`POST https://api.deepseek.com/chat/completions`，`thinking.type=disabled`，`response_format=json_object`
- 前端录音已是 16kHz PCM WAV，无需改录音器
- 密钥只进本地 `.env` 与 GitHub secrets，不入库

## 实现记录（CODE 阶段填写）

| 文件 | 改动说明 |
|------|----------|
| backend/src/services/deepseek/* | 新 ASR / Chat 客户端与解析逻辑，关闭 thinking |
| backend/src/controllers/voice.ts | 改为调用 DeepSeek |
| backend/.env.example、ecosystem、deploy workflow | StepFun 环境变量换成 DeepSeek |
| e2e/TEST-CATALOG.md、e2e/scenarios/voice.md | 映射更新 |

## 确认

- [x] 验收标准已与需求方/用户确认
- [x] 可以进入 CODE 阶段
