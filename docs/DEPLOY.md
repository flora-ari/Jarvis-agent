# 远端部署与功能说明

## 部署架构

- 系统环境：Ubuntu 24.04、`nginx`、Node.js `22+`、`acme.sh`（HTTPS 证书自动续期）
- 后端服务：部署于 `/opt/jarvis-backend`，由 systemd `jarvis-backend` 托管，仅监听 `127.0.0.1:8787`（API + WebSocket）与 `127.0.0.1:8788`（Auth）
- nginx 反向代理：
  - 将 `/api/auth/` 反代至 `127.0.0.1:8788`，其余路径反代至 `127.0.0.1:8787`（需开启 WebSocket upgrade）
  - 微信回调 `/bridge/wechat/official` 与 `/MP_verify_*.txt` 允许微信服务器访问
  - 域名就绪后 80 端口 301 重定向至 443（HTTPS）

### 环境变量

在 `/opt/jarvis-backend/.env.local` 中配置（切勿提交至仓库）：

```env
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
LOCAL_ACCOUNT=...
LOCAL_PASSWORD=...
LOCAL_USER_NAME=...
LOCAL_JWT_SECRET=...
IP_ALLOWLIST=true
```

### systemd 服务示例

```ini
[Unit]
Description=Jarvis Agent Backend
After=network.target

[Service]
WorkingDirectory=/opt/jarvis-backend
ExecStart=/usr/bin/node --env-file=.env.local server.mjs
Restart=always
User=jarvis

[Install]
WantedBy=multi-user.target
```

### 部署与健康检查

```bash
rsync -av server/ root@HOST:/opt/jarvis-backend/
ssh root@HOST 'chown -R jarvis:jarvis /opt/jarvis-backend && systemctl restart jarvis-backend'
```

健康检查与自测（将 `<your-domain>` 替换为实际域名或服务器地址）：
- `https://<your-domain>/health` → `200`
- `https://<your-domain>/api/auth/get-session`（未登录）→ `401`
- `https://<your-domain>/v1/users/me` → `200`
- `https://<your-domain>/v2/today-pages/bundles/<hash>.tckb` → `200 application/octet-stream`（Zip）
- 会话持久化：客户端重启后 `/api/auth/token` 正常返回 `200`，无需重新登录

**安全注意**：
- 云服务器安全组仅放行 80 / 443，不要对外放行 8787 / 8788。
- 服务器 `.env.local` 含模型 API Key 等密钥，仅限服务账号可读，切勿提交到仓库或外发。

## 访问控制（动态 IP 白名单）

访问控制由后端完成（在 `/opt/jarvis-backend/.env.local` 中配置 `IP_ALLOWLIST=true` 开启）：

- `/api/auth/*` 对公网开放，验证成功后来源 IP 自动写入 `/opt/jarvis-backend/data/allowed-ips.json`
- `/v1/*`、`/v2/*`、`/memory`、`/ws-ticket` 仅允许白名单内 IP 访问，否则返回 `403`
- 同一 IP 10 分钟内连续 8 次验证失败触发限流（`429`）
- 更换网络后，重新登录一次即可自动放行新 IP，无需修改 nginx 配置
- `/bridge/wechat/official` 与 `/MP_verify_*.txt` 已加入白名单例外，用于微信公众平台回调验证

## 账号密码登录

- 支持账号 + 密码登录（登录页前缀显示“账号”，支持字母、数字及 `._@-`）
- 服务端在 `/opt/jarvis-backend/.env.local` 通过 `LOCAL_ACCOUNT` 与 `LOCAL_PASSWORD` 配置凭据，并兼容去掉可选的 `+86` 前缀

## 设置页功能

已覆盖 13 个设置分区（`account` / `models` / `usage` / `connectors` / `devices` / `skills` / `channels` / `general` / `shortcuts` / `startup` / `share-links` / `about` / `support`）：

| 设置项 | 功能状态 |
|---|---|
| 模型 | 支持官方模型目录展示、默认模型切换与自定义模型增删改查及连通性测试 |
| 个人资料 | `PATCH /v1/users/me`、`PATCH /v1/bff/profile` 支持修改昵称/头像并持久化至 `data/profile.json` |
| 技能 | 支持列表展示、详情查看与 `PATCH /v1/skills/:name` 启停切换 |
| 连接应用 | 支持详情查看、8 个本地 Token/Key 直连连接器与自定义 MCP 管理 |
| 连接设备 | 展示当前设备状态，保留本地系统权限授权流程 |
| 连接聊天工具 | 支持微信 ClawBot 扫码绑定、消息桥接与公众号回调状态展示 |
| 联系支持 | 支持分类选择与留言提交 |
| 分享链接管理 / 用量 | 已提供完整接口与空态展示 |

## 早晚报与健康数据

### 早晚报偏好

- `GET /v2/today-pages/briefs/preferences`
- `PUT /v2/today-pages/briefs/:id/preference`（早/晚报内容偏好与版本控制）
- `PUT /v2/today-pages/briefs/:id/enabled`（推送开关）
- `PUT /v2/today-pages/briefs/:id/schedule`（推送时间）
- `GET /v2/today-pages/briefs?kind=morning_brief|evening_brief`

### 健康数据录入

- 记忆页健康卡片支持查看睡眠、静息心率、HRV 与步数指标
- 健康页右下角提供“＋ 录入健康数据”入口，点击后通过系统浏览器打开后端 `/health-entry` 表单页
- 提交后写入 `data/health-import.json`，健康页优先展示导入数据（最近 7 天）
- 可选设置 `HEALTH_DEMO=true` 开启本地演示数据，删除该环境变量即恢复真实数据/空态

## 自定义 MCP

设置 → 连接应用 → `+` 添加自定义 MCP：

- `POST /v1/mcp-servers/probe`：执行 Streamable HTTP MCP `initialize` 与 `tools/list` 探测，兼容 JSON 与 SSE 响应
- 支持增删改查、图标、认证方式、inventory refresh、operations 轮询与连接器详情
- 配置持久化至 `data/mcp-servers.json`，认证凭据保存至 `data/mcp-credentials.json`（接口不返回明文）
- 认证方式支持 Bearer Token、API Key Header 与自定义 Header
- **对话工具调用**：发送消息时自动将可用 MCP 工具注入 OpenAI `tools`，模型返回 `tool_calls` 后由后端执行 MCP `tools/call` 并将结果回填给模型（最多 4 轮）
- **多模型兼容**：默认使用 DeepSeek，支持通过 `CHAT_BASE_URL` / `CHAT_API_KEY` / `CHAT_MODEL` 或 `CHAT_PROVIDERS` JSON 按模型 `optionId` 映射任意 OpenAI 兼容供应商

## 连接器支持

- 已实现 `/v1/connectors/:id`、`authorization-notice`、`connection`、`credential-form`、`accounts`、`credentials`、`oauth/start|status` 等接口
- 8 个连接器支持本地 Token/Key 直连并自动接入对话 function calling：
  - 腾讯地图、Notion、Todoist、Linear、Slack、GitLab、Airtable、Figma
  - 凭据保存于 `/opt/jarvis-backend/data/connector-credentials.json`，接口不回显
  - 验证通过后设置页轮询 `/connector-status` 自动刷新状态
- 其余需要厂商 OAuth 授权的连接器标记为“即将开放”
- 本地系统连接器（Windows 桌面 / 文稿 / 下载 / 命令行）保持设备授权流程

## 微信消息桥、ClawBot 与公众号接入

- 后端提供 `/bridge/wechat/register|inbound|heartbeat|status` 与 `/wechat-bridge` 说明页
- 支持搭配 `wechat-bridge/openclaw-sidecar.mjs` 实现微信 ClawBot 扫码绑定、消息收发与主动提醒
- 桥接器在线时渠道状态自动变为 `connected`，收到消息后交由后端模型（含 MCP / 连接器工具）生成回复；超过 2 分钟无心跳自动离线
- **微信公众号回调**：`/bridge/wechat/official` 支持 GET 签名校验、POST 明文 XML 同步回复以及安全模式 AES 加解密
  - 配置 `WECHAT_OFFICIAL_TOKEN` / `WECHAT_OFFICIAL_APPID` / `WECHAT_OFFICIAL_SECRET` 后，长耗时回复自动改用微信客服消息 API 异步发送
  - 微信公众平台验证通过后渠道状态自动显示为已连接
