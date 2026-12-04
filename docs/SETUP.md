# Local Setup

## 1. 后端

```bash
cd server
cp .env.example .env.local   # 如存在
npm install
npm start
```

`.env.local` 至少需要：

```env
DEEPSEEK_API_KEY=...
LOCAL_ACCOUNT=...
LOCAL_PASSWORD=...
LOCAL_JWT_SECRET=...
```

## 2. 桌面端

```bash
cd desktop
npm install
npm run build
node scripts/prepare-runtime.mjs
```

启动 `dev-runtime/TodayCN.runtime.exe`。

## 3. 微信 ClawBot

```bash
cd wechat-bridge
npm install
```

配置 `openclaw-sidecar.env`（不要提交）：

```env
TODAY_BACKEND=https://YOUR_DOMAIN
OPENCLAW_BRIDGE_SECRET=...
```

启动：

```powershell
node openclaw-sidecar.mjs
```

在客户端 设置 → 连接聊天工具 → 微信 中扫码绑定。

## 4. 模型

默认使用 DeepSeek。可通过环境变量切换任意 OpenAI 兼容服务：

```env
CHAT_BASE_URL=
CHAT_API_KEY=
CHAT_MODEL=
```

或按模型 optionId 配置 `CHAT_PROVIDERS`。

## 5. 数据

- 长期记忆：`server/data/memory-entries.json`
- 聊天写回：`server/data/clawbot-messages.json`
- 任务：`server/data/local-automations.json`
- 连接器凭据：`server/data/connector-credentials.json`

这些运行数据不进入 Git。
