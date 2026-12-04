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

```bash
cd server
npm install
npm start
```

默认监听端口：
- `127.0.0.1:8788`：认证服务（账号密码登录）
- `127.0.0.1:8787`：核心 API 与 WebSocket `/ws`

详细配置与接口说明见 [`server/README.md`](server/README.md)。

### 2. 构建桌面端

```bash
cd desktop
npm install
npm run build
node scripts/prepare-runtime.mjs
```

构建产物输出至 `desktop/dist/`（包含主进程、preload 与 Web 运行时宿主），执行 `prepare-runtime.mjs` 后可在 `desktop/dev-runtime/` 中启动开发运行时。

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
