# Today Server

本地/云端 Today 后端，提供认证、API、WebSocket、聊天、记忆、任务、健康与连接器能力。

## 启动

```bash
npm install
npm start
```

端口：

- `8788`：认证
- `8787`：API 与 WebSocket

## 配置

使用 `.env.local`（不提交）：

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

## 主要能力

- 账号密码登录与会话
- 聊天历史、模型回复与 WebSocket 推送
- Today 页面与卡片
- 任务 / 自动化
- 记忆概览、云端记忆条目与知识库
- 健康数据概览
- 连接器目录与本地凭据工具
- MCP 服务管理与工具调用
- 微信消息桥 / ClawBot 状态中继

## 常用接口

| 接口 | 说明 |
|---|---|
| `/health` | 健康检查 |
| `/api/auth/*` | 认证 |
| `/v1/users/me` | 用户资料 |
| `/v1/messages` | 消息写入 |
| `/v1/conversations/messages` | 会话消息 |
| `/v2/today-pages` | Today 页面 |
| `/v1/automations` | 任务 |
| `/v1/memories/entries` | 云端记忆 |
| `/v1/memories/search` | 记忆搜索 |
| `/v1/memories/knowledge-base` | 知识库分组 |
| `/v1/health/overview` | 健康概览 |
| `/v1/connector-tools` | 连接器工具 |
| `/v1/mcp-servers` | MCP 服务 |
| `/bridge/wechat/*` | 微信桥 |

## 数据文件

运行数据位于 `data/`，不进入 Git：

- `memory-entries.json`
- `clawbot-messages.json`
- `local-automations.json`
- `connector-credentials.json`
- `sessions.json`

## 测试

使用 `curl` 或客户端设置页逐项验证；部署与本地配置见 `../docs/`。
