# 微信消息桥（本地）

Today 重构版提供的是**桥接接口**，不是微信协议实现。原版 Today 的微信能力来自 Today 云端的微信通道；本地后端没有那条云端通道，所以需要在本机运行一个微信桥接器。

## 协议

启动桥接器后先注册：

```http
POST /bridge/wechat/register
Content-Type: application/json

{"name": "我的微信桥"}
```

返回：

```json
{"token":"...","inboundUrl":"http://127.0.0.1:8787/bridge/wechat/inbound","heartbeatUrl":"...","statusUrl":"..."}
```

收到微信消息后：

```http
POST /bridge/wechat/inbound
Authorization: Bearer <token>
Content-Type: application/json

{"from":"wxid_xxx","fromName":"张三","text":"帮我看看今天的安排","messageId":"..."}
```

返回 `{"reply":"..."}`，桥接器把 `reply` 发回微信。

每 30 秒：

```http
POST /bridge/wechat/heartbeat
Authorization: Bearer <token>
```

断开：

```http
DELETE /bridge/wechat
Authorization: Bearer <token>
```

桥接器在线时，`/v1/channels` 会把微信显示为已连接，`/bridge/wechat/status` 返回在线状态。超过 2 分钟没有心跳会自动离线。

## 通用 HTTP 适配器

`http-adapter.mjs` 启动一个本地 HTTP 服务，任何微信自动化工具只要把消息 POST 到它即可：

```powershell
node D:\TodayCN-RE\wechat-bridge\http-adapter.mjs
# 默认监听 127.0.0.1:8898，POST http://127.0.0.1:8898/wechat/inbound
```

适配器会自动注册到 `http://127.0.0.1:8787`（可用 `TODAY_BACKEND` 覆盖），并自动心跳。

## 接入真实微信的现实约束

- 当前机器安装的是 **微信 4.1.15**（`D:\Weixin\Weixin.exe`）
- 常见开源方案（WeChatFerry、wechaty-puppet-xp）主要支持微信 **3.9.x**，不保证支持 4.x
- Wechaty 的稳定个人号 puppet 通常需要付费 token
- 官方开放平台没有“读取个人微信好友聊天”的 API；公众号/企业微信只能覆盖各自场景
- 个人号注入/自动化存在微信账号被限制的风险，需要你确认后再启用

因此这个仓库提供的是**稳定的桥接协议和适配器入口**；真实微信侧的适配器需要根据你的微信版本选择：

1. 有支持微信 4.x 的 Wechaty/wcf 适配器：把消息转给 `http-adapter.mjs`
2. 愿意装微信 3.9.x + WeChatFerry/wechaty-puppet-xp：可做完整自动化，但有账号风险
3. 用企业微信官方 API：稳定合规，但只能覆盖企业微信/外部联系人场景
4. 继续用原版 Today 的云端微信通道，重构版负责其他功能

## 测试

`mock-bridge.mjs` 会注册、发送一条测试消息、打印模型回复并保持心跳：

```powershell
node D:\TodayCN-RE\wechat-bridge\mock-bridge.mjs
```

## 官方路线：微信公众号机器人（推荐，合规稳定）

如果你说的“微信机器人”是类似官方 Today 的微信通道，官方可行方案是**微信公众号/服务号**。重构版已经实现了公众号服务器回调：

- 回调 URL：`https://ai.xiaodaiyang.top/bridge/wechat/official`
- 支持明文模式；GET 签名校验、POST 文本消息、同步 XML 回复
- 配置 `WECHAT_OFFICIAL_APPID` / `WECHAT_OFFICIAL_SECRET` 后，超过 5 秒的回复会改用微信客服消息 API 异步发送
- 公众号服务器验证通过后，重构版微信状态自动显示“已连接”

### 当前状态（2026-12-04）

- 服务号：小呆羊智能科技（AppID `wx7679cfd43e53b32f`）
- 服务器 URL：`https://ai.xiaodaiyang.top/bridge/wechat/official`
- 微信平台已通过 GET 校验，`verifiedAt` 已写入
- 当前为**明文模式**，明文消息收发已实测通过
- 安全模式 AES 解密/加密也已实现并单独测试通过，切换安全模式可直接用

### 配置步骤

1. 注册微信公众号（建议服务号；订阅号部分客服接口受限）
2. 微信公众平台 → 设置与开发 → 基本配置，拿到 AppID / AppSecret
3. 服务器配置：
   - URL：`https://ai.xiaodaiyang.top/bridge/wechat/official`
   - Token：自己生成一个随机字符串
   - EncodingAESKey：可留空或生成；消息加解密方式选**明文模式**
   - IP 白名单：加入服务器公网 IP `8.155.132.35`
4. 在 `/opt/today-backend/.env.local` 增加：
   ```
   WECHAT_OFFICIAL_TOKEN=你填的Token
   WECHAT_OFFICIAL_APPID=公众号AppID
   WECHAT_OFFICIAL_SECRET=公众号AppSecret
   WECHAT_OFFICIAL_NAME=你的公众号名称
   ```
5. `systemctl restart today-backend`
6. 在公众平台点“提交/启用”，服务器会收到 GET 校验；通过后微信状态变已连接

限制：公众号只能和**关注了该公众号的微信用户**对话，不能读取你的个人微信好友聊天。个人好友需要先关注公众号，或走个人号自动化（有风险）。

## 其他官方/第三方机器人

- 企业微信/微信客服：官方 API，可接外部微信用户，需要企业微信组织和客服账号
- Coze/Dify/自建机器人：只要能把消息 POST 到 `/bridge/wechat/inbound` 或实现 `http-adapter.mjs` 协议，就能接

