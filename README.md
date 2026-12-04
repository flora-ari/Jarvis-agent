# Jarvis Agent

桌面端 AI 个人助理应用与自托管后端工程，包含 Electron 桌面客户端、Next.js Web 前端工程、Node.js 本地/远端后端服务以及微信消息桥接与 ClawBot 集成服务。

## 目录结构

```
.
├─ desktop/            Electron 桌面端工程（主进程 / preload / web runtime host / packages）
├─ web/                Next.js Web 前端工程（路由、静态资源与组件运行时）
├─ server/             Node.js 自托管后端（认证、会话、首页卡片、任务、MCP、连接器、健康数据、记忆库）
├─ wechat-bridge/      微信消息桥接协议、OpenClaw ClawBot sidecar、MCP Server 与通用 HTTP 适配器
├─ docs/               远端部署、本地配置与端到端验证文档
└─ README.md
```

## 快速开始

### 1. 启动后端服务

使用 Node.js 24 或更新版本。首次使用先参考 `server/.env.example` 创建本地 `server/.env.local`，填写自己的 `LOCAL_ACCOUNT`、`LOCAL_PASSWORD` 和随机 `LOCAL_JWT_SECRET`；已有配置不要覆盖。**本地登录不需要手机号、短信验证码或原云账号。** 模型密钥可在需要聊天时另行配置。

在仓库根目录执行：

```powershell
npm --prefix server install
```

```powershell
npm --prefix server start
```

默认监听端口：
- `127.0.0.1:8788`：账号密码认证；健康检查 `/api/auth/ok`
- `127.0.0.1:8787`：核心 API 与 WebSocket `/ws`；健康检查 `/health`

详细配置与接口说明见 [`server/README.md`](server/README.md)。

### 2. 构建并启动桌面端

在仓库根目录执行：

```powershell
npm --prefix desktop install
```

```powershell
npm --prefix desktop run build
```

```powershell
node desktop/scripts/prepare-runtime.mjs
```

```powershell
& ".\desktop\dev-runtime\TodayCN.runtime.exe"
```

准备脚本默认复用**当前项目** `desktop/dev-runtime/` 的完整运行时，校验资源后可逆替换应用 payload，并保留旧副本。生成的开发副本默认启用本地账号密码页、使用独立的 `Jarvis Agent Local-<项目标识>` 用户目录，并关闭自动更新；不修改原安装或源包的云配置默认值。不要用 `TodayCN.exe` 更新启动器或裸 `electron .` 替代此运行时。

**资源前提：** Electron 外壳、Windows Native Host、Web runtime ASAR 和已恢复的预构建页面不随 Git 上传。当前机器已有的资源可复用；新目录/新机器须自行准备有权使用的完整本地资源。没有运行时外壳时，脚本要求显式安装版本目录；资源不全会先报错，不会删除旧应用。仅 `npm run build` 不代表整个上游产品及二进制都已从源码重建。

本地模式、临时端点覆盖及详细说明见 [`docs/SETUP.md`](docs/SETUP.md)；本轮测试范围与限制见 [`docs/VALIDATION.md`](docs/VALIDATION.md)。

### 3. 启动微信消息桥 / ClawBot（可选）

使用 OpenClaw ClawBot sidecar（支持扫码绑定、消息收发与主动提醒）：

```powershell
node wechat-bridge/openclaw-sidecar.mjs
```

或启动通用 HTTP 适配器：

```bash
cd wechat-bridge
npm install
node http-adapter.mjs
```

详细接入方式（含 ClawBot 扫码绑定、微信公众号回调与通用 HTTP 适配器）见 [`wechat-bridge/README.md`](wechat-bridge/README.md)。

## 主要功能

- **多模型对话与工具调用**：支持 DeepSeek 及任意 OpenAI 兼容模型/供应商，支持自定义模型配置与多轮 MCP / 连接器 function calling。
- **自定义 MCP 管理**：支持 Streamable HTTP（JSON / SSE）探测、工具列表刷新与多种鉴权方式（Bearer / API Key / 自定义 Header）。
- **连接器生态**：支持腾讯地图、Notion、Todoist、Linear、Slack、GitLab、Airtable、Figma 等本地凭据直连并接入对话工具。
- **首页卡片、任务与早晚报**：支持 `.tckb` 卡片 bundle 渲染、自动化任务管理以及早晚报偏好、开关与推送计划配置。
- **健康数据与云端记忆库**：支持手动录入与健康数据概览，支持云端记忆条目增删改查、关键词检索与知识库分组。
- **微信消息桥与 ClawBot**：支持微信 ClawBot 扫码绑定、消息收发与主动提醒，同时支持本地 HTTP 桥接协议与微信公众号服务器回调（明文模式 / 安全模式 AES 加解密）。

## 敏感配置说明

敏感配置仅放在本地环境文件中，不进入仓库：

- `server/.env.local`
- `wechat-bridge/openclaw-sidecar.env`
- `.secrets/`

## 更多文档

- [`server/README.md`](server/README.md)：后端架构、接口、连接器与环境变量说明
- [`docs/DEPLOY.md`](docs/DEPLOY.md)：远端生产部署、HTTPS、动态 IP 访问控制与功能清单
- [`docs/SETUP.md`](docs/SETUP.md)：本地环境配置、模型切换与运行数据说明
- [`wechat-bridge/README.md`](wechat-bridge/README.md)：微信 ClawBot、消息桥接协议与公众号配置指南
- [`docs/VALIDATION.md`](docs/VALIDATION.md)：端到端功能与冒烟测试记录
