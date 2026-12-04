# 微信消息桥（wechat-bridge）

提供 Jarvis Agent 自托管后端的微信消息桥接协议、OpenClaw ClawBot sidecar、MCP Server、通用 HTTP 适配器、测试脚本以及微信公众号回调接入指南。

## 模块组成

- `openclaw-sidecar.mjs`：本机 sidecar，轮询 Jarvis 后端、启动 OpenClaw 登录、上传二维码、上报状态并维持微信通道
- `today-mcp-server.mjs`：Jarvis MCP Server，向 OpenClaw 暴露用户资料、记忆、任务、简报、健康与连接器工具
- `http-adapter.mjs`：通用 HTTP 适配器，可对接任意外部消息自动化实现
- `mock-bridge.mjs`：本地联调测试脚本

## 方式一：OpenClaw ClawBot（支持扫码绑定与主动提醒）

### 1. 配置与启动

在 `wechat-bridge/openclaw-sidecar.env` 中配置（不提交至仓库）：

```env
TODAY_BACKEND=https://<your-domain>
OPENCLAW_BRIDGE_SECRET=...
OPENCLAW_BIN=<path-to-openclaw>
```

启动 sidecar：

```powershell
cd wechat-bridge
npm install
node openclaw-sidecar.mjs
```

### 2. 客户端扫码绑定

1. 打开 Jarvis 客户端：**设置 → 连接聊天工具 → 微信**
2. 点击“连接”
3. 扫描弹窗中的 ClawBot 二维码
4. 绑定成功后状态自动变为“已连接”

### 3. 注册 Jarvis MCP Server

将 MCP Server 注册到 OpenClaw：

```bash
openclaw mcp add jarvis \
  --command "node" \
  --arg "<path-to-repo>/wechat-bridge/today-mcp-server.mjs" \
  --cwd "<path-to-repo>/wechat-bridge" \
  --env TODAY_BACKEND=https://<your-domain> \
  --no-probe
```

### 4. 主动消息推送

可通过 OpenClaw cron 向已绑定的 ClawBot 定时投递消息：

```bash
openclaw cron add --name "早间简报" --cron "0 8 * * *" --tz Asia/Shanghai \
  --session main --channel openclaw-weixin --to "<peer-id>" \
  --message "生成今天的早间简报" --announce
```

## 方式二：通用 HTTP 适配器与桥接协议

### 协议说明

1. 注册桥接器：`POST /bridge/wechat/register`，返回 `token` 及 `inboundUrl` / `heartbeatUrl` / `statusUrl`
2. 转发入站消息：`POST /bridge/wechat/inbound`（携带 `Authorization: Bearer <token>`），后端调用模型（含 MCP / 连接器工具）后返回 `{"reply":"..."}`
3. 心跳保活：每 30 秒发送 `POST /bridge/wechat/heartbeat`，超过 2 分钟无心跳自动离线
4. 状态查询与注销：`GET /bridge/wechat/status`、`DELETE /bridge/wechat`

桥接器在线时，`/v1/channels` 会将微信显示为已连接。

### 启动通用 HTTP 适配器

```powershell
node wechat-bridge/http-adapter.mjs
# 默认监听 127.0.0.1:8898，POST http://127.0.0.1:8898/wechat/inbound
```

适配器会自动注册到 `http://127.0.0.1:8787`（可通过环境变量 `TODAY_BACKEND` 覆盖），并自动维持心跳。

### 本地测试

`mock-bridge.mjs` 会自动注册、发送一条测试消息、打印模型回复并保持心跳：

```powershell
node wechat-bridge/mock-bridge.mjs
```

## 方式三：微信公众号回调（可选）

后端内置微信公众号服务器回调接口 `/bridge/wechat/official`：

- 支持 GET 签名校验、POST 文本消息同步 XML 回复以及安全模式 AES 加解密
- 配置 `WECHAT_OFFICIAL_APPID` / `WECHAT_OFFICIAL_SECRET` 后，超过 5 秒的回复会自动改用微信客服消息 API 异步发送
- 公众号服务器验证通过后，微信渠道状态自动显示为“已连接”

### 配置步骤

1. 在微信公众平台 → 设置与开发 → 基本配置获取 `AppID` 与 `AppSecret`
2. 填写服务器配置：
   - URL：`https://<your-domain>/bridge/wechat/official`
   - Token：自定义随机字符串
   - EncodingAESKey：留空（明文模式）或生成（安全模式）
   - IP 白名单：加入后端服务器公网 IP
3. 在后端 `.env.local` 中增加配置：
   ```env
   WECHAT_OFFICIAL_TOKEN=你的Token
   WECHAT_OFFICIAL_APPID=公众号AppID
   WECHAT_OFFICIAL_SECRET=公众号AppSecret
   WECHAT_OFFICIAL_NAME=你的公众号名称
   ```
4. 重启后端服务并在微信公众平台点击“提交/启用”，完成 GET 校验后即可启用。

> 说明：微信公众号仅支持与已关注该公众号的用户对话，不支持读取个人好友聊天记录。
