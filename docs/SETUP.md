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

需要 Node.js 24+，以及当前项目已恢复的运行时和预构建页面。原软件的外壳、Native Host、ASAR 和 `dist/` 不进入 Git；源码仓库并非完整的上游 monorepo 或可独立重建全部二进制的安装包。

在仓库根执行：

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

- `prepare-runtime.mjs` 从脚本位置解析当前 `desktop/`，不依赖调用目录或过期 UUID。默认目标固定在当前项目 `desktop/dev-runtime/`。
- 有完整本地外壳时直接复用；没有时必须显式传入实际安装版本目录（第一个参数）。脚本不会猜测版本；源和目标不得重叠，目标不得越出当前 `desktop/` 或覆盖源码/构建目录。
- 准备前校验应用 payload、预构建页面、Native Host 与 prod Web manifest/ASAR，先暂存再替换；旧 app 作为 `resources/app.previous-*` 保留。缺资源应先恢复资源，不要删除校验或伪造空文件。
- 生成副本默认 `todayDesktopLocalMode=true`、自动更新关闭；源包默认云配置保持不变。必须先启动本地后端，再以 `LOCAL_ACCOUNT` / `LOCAL_PASSWORD` 登录，不需要手机号、短信或 `LOGIN_CODE`。
- 用户目录为系统 appData 下独立的 `Jarvis Agent Local-<项目路径标识>`，不会读取原 `Today CN` 登录资料，也不在准备时替换的 `resources/app/` 内。
- 内置 Web 继续使用 prod ASAR 和私有 IPC；`http://today-desktop.localhost` 是逻辑源，不是需额外启动的 TCP Web 服务。不要只切 staging/dev 或另起 standalone Next 来规避资源检查。

### 本地模式覆盖

常规生成副本无需额外变量。高级诊断可设置 `TODAY_DESKTOP_LOCAL_MODE=1`，并**成对**覆盖 `TODAY_LOCAL_API_ORIGIN` / `TODAY_LOCAL_AUTH_ORIGIN`；只允许带显式端口的 HTTP loopback origin，不接受凭据、路径、query、fragment 或外站地址。默认 API 为 `http://127.0.0.1:8787`，Auth 为 `http://127.0.0.1:8788`。`TODAY_DESKTOP_LOCAL_MODE=0` 显式关闭本地模式，此时不要保留本地端点变量。

HTTP 契约见 [`local-auth.schema.json`](../contracts/local-auth.schema.json)：POST `/api/auth/sign-in/username`，请求 `{username,password}`，成功取得不透明会话凭据，再走现有 session/JWT/身份一致性与加密落盘流程。密码不做 trim、不按验证码格式处理；凭据不进入 RPC 方法日志。配置缺失或密码错误不会伪造登录成功。

### 登录配置

`server/.env.local` 使用 UTF-8 **无 BOM**。仅配置自己的本地账号和强密码即可验证登录；模型 API key 与手机号无关。不要提交 `.env.local`、会话文件或运行日志。修改账号密码后重启后端。

配置本地凭据后，API 与 WS 默认要求认证；只有明确设置 `REQUIRE_AUTH=false` 才进入允许匿名 API/WS 的开发模式，不要在非隔离环境使用。第一次从匿名开发模式切换至账号密码模式，旧匿名会话不能继续使用，需要重新登录；原会话记录不会因此被删除。更换账号、密码或认证 secret 后也应重新登录。密码证明 sidecar 位于被忽略的 `server/data/`，不上传至仓库。

健康检查分别是 API `/health` 与 Auth `/api/auth/ok`；认证端口的 `/health` 返回 404，不应据此判断整个后端失效。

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
