# Today 本地后端（A 方案）

不经过 `api.todayai.cn` / `auth.todayai.cn`，用本机 Node 服务接管客户端；模型走 DeepSeek（Key 在 `.env.local`）。

## 启动

```bash
cd D:\TodayCN-RE\local-backend
npm start
```

端口：
- `127.0.0.1:8788` — auth（账号密码登录，默认 `sheep` / `[REDACTED]`，在 `.env.local` 的 `LOCAL_ACCOUNT` / `LOCAL_PASSWORD` 配置；未设置 `LOGIN_CODE` 时 `get-session` 自动返回本地用户）
- `127.0.0.1:8787` — API + WebSocket `/ws`
- `http://127.0.0.1:8787/assets/*` — 资产代理，缺失时从 `assets.todayai.cn` / `artifacts.todayai.cn` 拉取并缓存到 `assets/`

客户端：

```bash
D:\TodayCN-RE\dev-runtime\TodayCN.runtime.exe --remote-debugging-port=9222
```

`dev-runtime/resources/web-runtimes/prod.asar` 已被替换为指向本地的版本（原版保留为 `prod.asar.shipped`）。

## 数据来源（没有丢）

`seed/` 里的真实数据是从客户端自己的 IndexedDB（`canonical-chat`、`today-*`）导出的：

| 文件 | 内容 |
|---|---|
| `seed/canonical-chat.json` | 12 条真实会话消息（主会话 9 条） |
| `seed/today-agent-profile.json` | sheep 画像、小猪人设、`userFacts` 记忆正文 |
| `seed/today-feeds-query-cache-v2.json` | 真实 Today 卡片批次（8 个 widget） |
| `seed/today-query-cache.json` | `/v1/users/me` 完整响应、skills/channels 计数 |
| `seed/today-artifacts.json` | `/v1/today-pages/latest` 响应 |

服务端启动时读取这些文件，通过兼容接口回放：
- `GET /v1/conversations/messages` → 主会话历史（重写 conversationId/cursor，避免客户端 integrity 校验失败）
- `GET /v2/today-pages` → 真实 Today 卡片
- `GET /v1/users/me`、`/v1/bff/profile`、`/v1/agents/me` → 头像/名字/人设
- `GET /v1/memories/overview`、`/v1/memories/about-user`、`PROPFIND /memory` → 记忆正文
- `POST /v1/messages` → 调 DeepSeek，WS `chat.message_ready.v2`（canonical：`{messageProtocolVersion, conversationId, message, needPull}`）推送回复

## 已验证

- 免手机号自动登录
- 聊天历史完整显示（真实云端消息 + 本地 DeepSeek 回复），无“消息加载失败”横幅
- 实时发送：UI → `POST /v1/messages` → DeepSeek → WS → 气泡显示
- Today 首页真实卡片（“早上好，sheep / 第一份简报 / 简历口径 / 自测进度”），卡片内容用本地 `.tckb` 渲染
- 四个页签均正常：**Today**（真实卡片）、**任务**（空态 + 创建定时任务）、**记忆**（sheep 画像 / About-user）、**小猪**（动态 / 日记）
- 任务页“创建定时任务”能打开并显示三条快捷指令（晨间简报 / 周回顾 / 月报）
- 头像/名字/小猪人设从上缓存恢复
- 资产按需下载并落盘

## Today 卡片 bundle

原云端 `.tckb` 未随缓存落盘，`_tools/make-widget-bundles.mjs` 会为 `seed/` 里恢复出的 8 个 widget 各生成一个可渲染的本地 `.tckb`（`widget.mjs` 用 React 渲染标题+摘要），写入 `local-backend/widget-bundles/`，并把 `index.json` 里的新 hash 回填到 `/v2/today-pages` 响应。修改 seed 后重新执行：

```bash
node D:/TodayCN-RE/_tools/make-widget-bundles.mjs
```

随后重启本地后端。bundle 接口为 `GET /v2/today-pages/bundles/<hash>.tckb`。

## 真实响应 fixtures

2026-12-03 用 Reqable 从登录后的原版客户端抓到真实响应，已固化到 `real-fixtures.mjs`：

- 模型目录（官方 11 + 自定义 4）、20 个技能、110 个连接器、3 台设备
- Pro 套餐 + 用量明细、1 次重置、邀请配置、联系支持分类、真实 Today 批次
- 真实 Today 页面在 `seed/today-pages-real.json`，对应本地 `.tckb` 已生成

连接器展示真实目录，但“连接”动作在本地禁用，避免 OAuth 失败；微信显示“已连接”（来自真实账号），本地后端不转发微信消息。

## 设置页补齐

`settings-fixtures.mjs` 提供设置页所需的本地 fixtures，`server.mjs` 对应实现：

- 模型：`/v1/model-services/catalog|selection|custom-models/configs|test|custom-models`
- 连接应用：`/v2/connectors/view`（GitHub/Notion/Google 日历/Gmail/Slack，标记即将上线）
- 连接设备：`/v1/devices`（当前 Windows PC）
- 技能：`/v1/skills`、`/v1/skills/:name`（支持 PATCH 启停）
- 连接聊天工具：`/v1/channels`（本地模式返回空列表，避免真实连接失败）
- 订阅/用量：`/v1/pricing/model-option|resets|contact-us|plans|billing`、`/v1/pricing/status` 的 `usage:null`
- 分享链接：`/v1/file-links`
- 设置页引导：`/v1/guides`
- 个人资料：`PATCH /v1/users/me` / `/v1/bff/profile`，昵称持久化到 `data/profile.json`
- 空态：`/v1/health/*`、`/v1/diaries`、`/v1/day-in-progress/days`、`/v1/tasks/view|summary|heatmap|recommendations`、`/v1/ongoings`、`/v1/phone/calls`

## 远端部署

见 `D:\TodayCN-RE\DEPLOY-REMOTE.md`：`https://ai.xiaodaiyang.top`、systemd、nginx/acme.sh、受限 IP 与登录码。

## 已知限制

1. `/v1/tasks/new` 仍返回 404，但创建页本身可用（空线程 + 三条快捷指令）；真正提交建任务需要再补写接口。
2. Today 卡片是本地简化渲染（标题/摘要），原云端的富交互布局未恢复。
3. 日记、设备、健康、部分 feature flags 没有缓存，目前为空。
4. `seed/canonical-chat.json` 里的 `pendingOutbounds` 已被清理，不要回放。

## 安全

- `.env.local` 含 DeepSeek Key，**不要提交/外发**；建议在 DeepSeek 控制台重置一次。
- 本地服务只监听 `127.0.0.1`。
- `dev-runtime/resources/app/package.json` 已把 `todayDesktopUpdateEnabled` 设为 `false`（防止官方 1.28.2 更新覆盖本地 web runtime）；AppData 里已下载的 1.28.2 安装包已重命名为 `.disabled`。`recovered/desktop` 源码仍保留原值，重建时如需禁用请自行改回。

## 账号密码登录（2026-12-03）

客户端登录页已从手机号改为账号密码：

- 输入框显示“账号”，不再强制 `+86` 前缀；账号支持字母、数字、`._@-`，长度 1–64
- 原生主进程 `normalizePhoneNumber` 已放宽，账号 `sheep` 可通过（见 `dist/app/main/index.js`）
- 服务端 `phone-number/verify` 接受 `phoneNumber`/`account`/`identifier` + `code`/`password`，并会去掉可选的 `+86` 前缀
- 密码框目前沿用 6 位验证码输入组件，因此默认密码 `[REDACTED]` 为 6 位数字；如需改密码，请同步改 `LOCAL_PASSWORD` 并保持 6 位数字，或另做密码输入 UI
- 实测：`sheep` + `[REDACTED]` 在本地和 `https://ai.xiaodaiyang.top` 均可登录并进入 Today

## 健康数据手动录入（2026-12-03）

- 打开健康页（记忆 → 健康），右下角有“＋ 录入健康数据”悬浮按钮（预加载脚本注入，`/health` 路由显示）
- 点击后用系统浏览器打开 `http://127.0.0.1:8787/health-entry`（远端为 `https://ai.xiaodaiyang.top/health-entry`）
- 表单可录入：日期、睡眠小时、静息心率、HRV、步数；提交写入 `data/health-import.json`
- 健康页优先显示导入数据（最近 7 天），没有导入时才用 `HEALTH_DEMO` 演示值；删除 `data/health-import.json` 可回到演示/空数据
- 批量导入 iPhone 健康导出：`node D:/TodayCN-RE/_tools/import-apple-health.mjs <export.xml>`

## 自定义 MCP（2026-12-03）

设置 → 连接应用 → 右上角 `+` → 添加自定义 MCP，已经可以完整走通：

- `POST /v1/mcp-servers/probe` 会真实执行 MCP `initialize` + `tools/list`（Streamable HTTP，兼容 JSON 与 SSE 响应），返回客户端需要的 `setupVersion=1` 结构
- `POST /v1/mcp-servers`、`PATCH/DELETE /v1/mcp-servers/:id` 增删改查；服务器持久化到 `data/mcp-servers.json`
- `POST /:id/inventory/refresh` 会重新拉取工具列表；`/operations/:opId` 返回已完成操作，供客户端轮询
- `GET /v1/connectors/custom_mcp%3A<id>` 返回连接器详情，客户端“添加”后会跳转到详情页并显示“重新连接 MCP”
- 实测：`https://mcp.deepwiki.com/mcp`（无需认证）可探测到 3 个工具，创建后详情页正常
- 聊天中的实际工具调用已接入：发送消息时会把所有可用 MCP 工具转成 OpenAI `tools`，模型返回 `tool_calls` 后通过 MCP `tools/call` 执行，再把结果回填给模型，最多 4 轮
- 支持任意 OpenAI 兼容模型/供应商：
  - 默认使用 `DEEPSEEK_BASE_URL` / `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL`
  - 可用 `CHAT_BASE_URL` / `CHAT_API_KEY` / `CHAT_MODEL` 覆盖
  - 或用 `CHAT_PROVIDERS`（JSON）按设置里选中的模型 optionId 映射，例如：
    `CHAT_PROVIDERS={"model.glm-5.4":{"baseUrl":"https://open.bigmodel.cn/api/paas/v4","apiKey":"...","model":"glm-4.6"}}`
  - 设置里新增的自定义模型如果带 `baseUrl`/`apiKey`/`modelId`，会直接作为该模型的聊天通道
- 认证：支持 Bearer token、API key header、自定义 header；凭据保存在 `data/mcp-credentials.json`（仅本地，接口不返回明文），配置后会自动重新拉取工具
- 已实测：本地 `TestMCP` 的 `echo`/`add`、带 Bearer 认证的 MCP、远端 `DeepWiki` 的 `read_wiki_structure` 均由模型自动调用并基于工具结果回答
- OAuth 认证流程尚未完整实现；需要 OAuth 的服务请先用 Bearer/API key 方式接入

## 连接应用（本地版，2026-12-03）

之前 `/v1/connectors/:id` 没有实现，点开任意连接器都会报“无法加载你的连接器”。现在：

- 所有连接器的详情页都能打开，不再出现网络错误
- **真正可用的本地凭据连接器**（`authMethod: vault`）：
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
- 连接方式：打开连接器详情，点“连接”或右下角“使用 Token 连接”，浏览器会打开本地凭据表单；验证通过后写入 `data/connector-credentials.json`，设置页自动刷新为已连接
- 已连接的连接器工具会自动进入聊天的 function calling 工具列表
- 认证失败会在表单上显示供应商返回的错误，不会写入无效凭据
- 其余连接器（飞书、钉钉、企业微信、腾讯文档/会议、Google、Apple 等）需要各厂商 OAuth 应用或设备授权，本地版没有对应 app 凭据，因此显示“即将开放”，点击详情可看说明但不会假装连接
- 微信/Telegram：之前真实抓包里的“微信已连接”会误导；本地后端没有消息桥接，现已改为 `disconnected`，点击连接会明确提示需要云端渠道

本地系统能力（Windows 桌面/文稿/下载/命令行等）保留为设备连接器，由桌面客户端权限流程处理，不再被统一标记为即将开放。

## 微信消息桥（2026-12-03）

已实现类似 Today 云端消息桥的本地桥接协议（`server.mjs`）：

- `POST /bridge/wechat/register`：桥接器注册，返回 token 和 inbound/heartbeat 地址
- `POST /bridge/wechat/inbound`：桥接器把微信消息转发进来，后端调用小猪（含 MCP/连接器工具）后同步返回 `reply`
- `POST /bridge/wechat/heartbeat`：心跳，超过 2 分钟无心跳自动离线
- `GET /bridge/wechat/status`、`DELETE /bridge/wechat`
- 桥接器在线时 `/v1/channels` 的微信显示 `connected`；离线显示 `disconnected`
- 微信连接弹窗的 `qrcodeUrl` 指向 `/wechat-bridge` 说明页，不再打开原版授权页

桥接器代码与说明：`D:\TodayCN-RE\wechat-bridge\`。`mock-bridge.mjs` 已实测注册、发送消息、收到模型回复；`http-adapter.mjs` 可接任意微信自动化实现。

**官方公众号通道**：`/bridge/wechat/official` 已实现微信公众号服务器回调（签名校验、明文 XML、同步回复；配置 AppID/Secret 后使用客服消息 API 异步回复）。在微信公众平台把服务器 URL 指向该地址并配置 `WECHAT_OFFICIAL_TOKEN/APPID/SECRET` 后，微信状态会显示已连接。公众号只能和关注它的用户对话，不能读取个人好友聊天。

**限制**：本地只有桥接协议，没有个人微信协议实现。当前微信 4.1.15 不受常见开源 hook（WeChatFerry/wechaty-puppet-xp 主要支持 3.9.x）支持；个人微信也没有官方 API。真实接入需要支持 4.x 的适配器/付费 puppet，或改用企业微信官方 API，或继续用原版云端微信通道。

## 云端记忆库（2026-12-04）

- `GET/POST /v1/memories/entries`：列出/新增/更新记忆条目
- `GET /v1/memories/search?q=`：关键词搜索
- `PATCH/DELETE /v1/memories/entries/:id`
- 记忆持久化到 `data/memory-entries.json`
- `/v1/memories/about-user` 和 `/v1/memories/overview` 会把新记忆追加到「ClawBot 新记忆」段落，Today App 记忆页也能看到
- OpenClaw MCP 工具：`today_memory_save` / `today_memory_search` / `today_memories_list` / `today_memory_delete`
- OpenClaw 每天 03:10 运行「Today记忆整理」：读取最近对话，去重后把新事实写入云端记忆库

当前是关键词检索；语义向量检索需要 embedding 服务，后续可补。

