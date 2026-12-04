# Today V1

Today 桌面客户端、本地服务端与微信 ClawBot 集成工程。

## 目录结构

```
Today-RE-V1/
├─ desktop/            Electron 桌面端（主进程 / preload / 渲染宿主）
├─ web/                Next.js Web 运行时与页面资源
├─ server/             本地后端（API / Auth / WebSocket / 记忆 / 工具）
├─ wechat-bridge/      微信 ClawBot sidecar 与 Today MCP server
├─ docs/               部署、配置与验证文档
└─ README.md
```

## 快速启动

### 1. 本地后端

```bash
cd server
npm install
npm start
```

默认端口：

- `127.0.0.1:8788`：认证
- `127.0.0.1:8787`：API 与 WebSocket

### 2. 桌面端

```bash
cd desktop
npm install
npm run build
node scripts/prepare-runtime.mjs
```

构建完成后使用 `dev-runtime/TodayCN.runtime.exe` 启动。

### 3. 微信 ClawBot（可选）

```powershell
node wechat-bridge/openclaw-sidecar.mjs
```

详细配置见 `docs/DEPLOY.md` 与 `wechat-bridge/README.md`。

## 功能

- 账号密码登录
- Today 首页、任务、记忆、小猪对话
- 本地 DeepSeek / OpenAI 兼容模型接入
- MCP 工具调用
- 连接器本地凭据接入
- 微信 ClawBot 扫码绑定、消息收发与主动提醒
- 云端记忆库与知识库

## 配置

敏感配置只放在本地环境文件，不进入仓库：

- `server/.env.local`
- `wechat-bridge/openclaw-sidecar.env`
- `.secrets/`

参考 `server/README.md` 与 `docs/SETUP.md`。

## 文档

- `docs/DEPLOY.md`：服务器部署
- `docs/SETUP.md`：本地配置与迁移
- `docs/VALIDATION.md`：验证记录
