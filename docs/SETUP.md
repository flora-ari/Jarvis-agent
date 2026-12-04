# 本地配置与启动

## 1. 后端服务

```bash
cd server
npm install
npm start
```

在 `server/.env.local` 中配置基础环境变量（不提交至仓库）：

```env
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
LOCAL_ACCOUNT=...
LOCAL_PASSWORD=...
LOCAL_USER_NAME=...
LOCAL_JWT_SECRET=...
```

## 2. 桌面端

```bash
cd desktop
npm install
npm run build
node scripts/prepare-runtime.mjs
```

构建完成后在 `desktop/dev-runtime/` 中启动桌面端开发运行时。

## 3. 微信 ClawBot（可选）

```bash
cd wechat-bridge
npm install
```

在 `wechat-bridge/openclaw-sidecar.env` 中配置（不提交至仓库）：

```env
TODAY_BACKEND=https://<your-domain>
OPENCLAW_BRIDGE_SECRET=...
```

启动 sidecar：

```powershell
node openclaw-sidecar.mjs
```

在 Jarvis 客户端 **设置 → 连接聊天工具 → 微信** 中扫码完成绑定。

## 4. 模型配置

默认使用 DeepSeek，可通过环境变量切换任意 OpenAI 兼容服务：

```env
CHAT_BASE_URL=
CHAT_API_KEY=
CHAT_MODEL=
```

或按模型 `optionId` 配置 `CHAT_PROVIDERS`（JSON 格式）。

## 5. 运行数据

运行数据均保存在 `server/data/` 下，不进入 Git：

- 长期记忆：`server/data/memory-entries.json`
- 聊天写回：`server/data/clawbot-messages.json`
- 任务数据：`server/data/local-automations.json`
- 连接器凭据：`server/data/connector-credentials.json`
- 会话数据：`server/data/sessions.json`
