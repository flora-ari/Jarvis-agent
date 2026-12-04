# 后端服务（server）

自托管 Node.js 后端服务，接管 Jarvis Agent 桌面端认证、会话、首页卡片、任务/自动化、连接器、自定义 MCP、健康数据、云端记忆库与微信消息桥。模型默认走 DeepSeek（API Key 配置在 `.env.local`），同时兼容任意 OpenAI 格式接口。

## 启动

```bash
cd server
npm install
npm start
```

监听端口：
- `127.0.0.1:8788` — 认证服务（账号密码登录，在 `.env.local` 中通过 `LOCAL_ACCOUNT` / `LOCAL_PASSWORD` 配置）
- `127.0.0.1:8787` — 核心 API 与 WebSocket `/ws`
- `http://127.0.0.1:8787/assets/*` — 本地静态资产服务（缓存于 `assets/`）

## 环境变量配置

使用 `.env.local`（不提交至 Git）：

```env
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
LOCAL_ACCOUNT=...
LOCAL_PASSWORD=...
LOCAL_USER_NAME=...
LOCAL_JWT_SECRET=...
IP_ALLOWLIST=false
```

## 初始数据（seed）与核心接口

服务端启动时会加载 `seed/` 目录下的初始数据，并提供以下核心接口：

| 接口 | 说明 |
|---|---|
| `GET /health` | 健康检查 |
| `/api/auth/*` | 账号密码认证与会话管理 |
| `GET /v1/users/me`、`/v1/bff/profile`、`/v1/agents/me` | 用户与助理信息（支持 `PATCH` 修改昵称并持久化） |
| `GET /v1/conversations/messages` | 主会话历史 |
| `POST /v1/messages` | 写入消息并调用大模型，通过 WebSocket `chat.message_ready.v2` 推送回复 |
| `GET /v2/today-pages` | 首页卡片列表 |
| `GET /v2/today-pages/bundles/<hash>.tckb` | 首页卡片 widget bundle |
| `/v1/automations`、`/v1/tasks/*` | 任务与自动化管理 |
| `/v1/memories/overview`、`/v1/memories/about-user`、`PROPFIND /memory` | 记忆概览与 WebDAV 读取 |
| `/v1/memories/entries`、`/v1/memories/search`、`/v1/memories/knowledge-base` | 云端记忆条目、关键词搜索与知识库分组 |
| `/v1/health/*` | 健康数据概览与手动录入 |
| `/v2/connectors/view`、`/v1/connectors/:id`、`/v1/connector-tools` | 连接器目录、凭据与工具调用 |
| `/v1/mcp-servers/*` | 自定义 MCP 服务管理与探测 |
| `/bridge/wechat/*` | 微信消息桥、ClawBot 状态中继与公众号回调 |

## 账号密码登录

- 登录支持账号（支持字母、数字、`._@-`，长度 1–64）+ 密码
- 服务端 `phone-number/verify` 接受 `phoneNumber` / `account` / `identifier` + `code` / `password`，并兼容去掉可选的 `+86` 前缀
- 默认密码输入框沿用 6 位验证码组件，修改 `LOCAL_PASSWORD` 时请保持 6 位数字或同步调整前端输入组件

## 健康数据手动录入

- 打开健康页（记忆 → 健康），右下角提供“＋ 录入健康数据”悬浮按钮
- 点击后使用系统浏览器打开 `http://127.0.0.1:8787/health-entry`
- 支持录入日期、睡眠小时、静息心率、HRV、步数，提交后写入 `data/health-import.json`
- 健康页优先展示导入数据（最近 7 天），无导入数据时可由 `HEALTH_DEMO=true` 控制是否显示演示值

## 自定义 MCP 与多模型支持

在 设置 → 连接应用 → `+` 中可添加自定义 MCP：

- `POST /v1/mcp-servers/probe`：执行 Streamable HTTP MCP `initialize` + `tools/list`（兼容 JSON 与 SSE）
- `POST /v1/mcp-servers`、`PATCH/DELETE /v1/mcp-servers/:id`：持久化至 `data/mcp-servers.json`
- `POST /:id/inventory/refresh`、`/operations/:opId`：刷新工具列表与操作状态轮询
- 认证方式：支持 Bearer Token、API Key Header 与自定义 Header，凭据保存于 `data/mcp-credentials.json`（接口不返回明文）
- 对话工具调用：发送消息时自动把可用 MCP 工具转为 OpenAI `tools`，收到 `tool_calls` 后执行 MCP `tools/call` 并回填结果，最多 4 轮
- 多模型/供应商配置：
  - 默认：`DEEPSEEK_BASE_URL` / `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL`
  - 全局覆盖：`CHAT_BASE_URL` / `CHAT_API_KEY` / `CHAT_MODEL`
  - 按模型 `optionId` 映射：`CHAT_PROVIDERS`（JSON），例如：
    `CHAT_PROVIDERS={"model.glm-5.4":{"baseUrl":"https://open.bigmodel.cn/api/paas/v4","apiKey":"...","model":"glm-4.6"}}`
  - 在设置中新增的自定义模型若配置了 `baseUrl` / `apiKey` / `modelId`，会直接作为该模型的对话通道

## 连接应用（本地凭据直连）

以下 8 个连接器支持本地 Token/Key 直连（`authMethod: vault`），验证通过后写入 `data/connector-credentials.json` 并自动接入聊天 function calling：

| 连接器 | 凭据 | 已实现工具 |
|---|---|---|
| 腾讯地图 | 腾讯位置服务 Key | 地点搜索 / 地理编码 / 逆地理编码 / 驾车路线 |
| Notion | Integration Token | 搜索 / 读页面 / 查数据库 / 建页面 / 追加段落 |
| Todoist | API Token | 项目 / 任务列表 / 建任务 / 完成任务 |
| Linear | API Key | issue 列表 / 团队 / 建 issue / 项目 |
| Slack | Bot/User Token | 频道 / 读消息 / 发消息 / 用户 |
| GitLab | Personal Access Token | 项目 / issue / 搜索 / 建 issue |
| Airtable | Personal Access Token | 列表记录 / 建记录 |
| Figma | Personal Access Token | 文件 / 评论 / 节点 |

其余需要各厂商 OAuth 应用的连接器默认显示“即将开放”；本地系统能力（Windows 桌面 / 文稿 / 下载 / 命令行）由桌面客户端权限流程处理。

## 微信消息桥与 ClawBot

后端内置微信桥接协议与 ClawBot 状态中继：

- `POST /bridge/wechat/register`：桥接器注册，返回 token 与 inbound / heartbeat 地址
- `POST /bridge/wechat/inbound`：转发入站消息，调用模型（含 MCP / 连接器工具）后同步返回 `reply`
- `POST /bridge/wechat/heartbeat`：心跳保活，超过 2 分钟无心跳自动离线
- `GET /bridge/wechat/status`、`DELETE /bridge/wechat`：状态查询与注销
- **微信公众号回调**：`/bridge/wechat/official` 支持 GET 签名校验、POST 明文 XML 同步回复及安全模式 AES 加解密；配置 `WECHAT_OFFICIAL_TOKEN` / `WECHAT_OFFICIAL_APPID` / `WECHAT_OFFICIAL_SECRET` 后可通过客服消息 API 异步回复

桥接器与 sidecar 代码见 [`../wechat-bridge/README.md`](../wechat-bridge/README.md)。

## 云端记忆库与运行数据

- `GET/POST /v1/memories/entries`：列出、新增或更新记忆条目
- `GET /v1/memories/search?q=`：关键词搜索
- `GET /v1/memories/knowledge-base`：知识库分组展示
- `PATCH/DELETE /v1/memories/entries/:id`：更新或删除记忆条目
- 运行数据位于 `data/` 目录（不进入 Git），包含 `memory-entries.json`、`clawbot-messages.json`、`local-automations.json`、`connector-credentials.json`、`sessions.json` 等。

## 远端部署与安全

- 远端部署方案见 [`../docs/DEPLOY.md`](../docs/DEPLOY.md)
- 本地配置指南见 [`../docs/SETUP.md`](../docs/SETUP.md)
- `.env.local` 含敏感 API Key，切勿提交到仓库或外发
- 本地模式下服务仅监听 `127.0.0.1`
