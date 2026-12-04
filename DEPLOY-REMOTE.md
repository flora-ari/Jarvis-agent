# Today 远端部署（A 方案）

目标：`https://ai.xiaodaiyang.top` → 腾讯云 `8.155.132.35` 上的本地后端；客户端可切到远端。

## 当前进度（2026-12-02 22:15 已完成）

- Ubuntu 24.04：`nginx 1.24`、Node `22.20.0`、`acme.sh 3.1.8`
- 后端：`/opt/today-backend`，systemd `today-backend`，只监听 `127.0.0.1:8787/8788`
- 登录：`LOGIN_CODE` 已设置（见 `D:\TodayCN-RE\.secrets\login-code.txt`），未登录 `get-session` 返回 401
- HTTPS：Let's Encrypt 证书已签发并安装
  - 域名：`ai.xiaodaiyang.top`
  - 证书：`/etc/nginx/ssl/ai.xiaodaiyang.top.fullchain.pem`
  - 到期：2027-03-02，acme.sh cron 自动续期
- nginx：80 → 301 到 443；443 反代 `/api/auth/` → 8788，其余 → 8787，支持 WebSocket
- 公网自测：`https://ai.xiaodaiyang.top/health` → 200；`/api/auth/get-session` 未登录 → 401；`/v1/users/me` → 200
- 远端客户端：`D:\TodayCN-RE\dev-runtime-remote` 已启动并登录成功；`verify → token → users/me → today-pages → conversations/messages` 全 200
- 远端资产：`/assets/.../profile-v1-lilac-....png` → 200 `image/png`（457 KB）
- 远端聊天：`POST /v1/messages` → DeepSeek → 主会话历史新增 assistant “OK”
- 远端 `.tckb`：`/v2/today-pages/bundles/<hash>.tckb` → 200 `application/octet-stream`（Zip）
- 会话持久化：客户端重启后 `/api/auth/token` 仍 200，无需重新登录
- 访问控制：非白名单 IP 访问 `/v1` 返回 403；登录码验证成功后自动放行当前 IP；当前公网 IP 正常 200

**注意**：腾讯云安全组只需放行 80/443；8787/8788 不要放行。

## 设置页补齐（2026-12-02 晚）

已用远端客户端逐项点开验证，均不再出现“出现了一些问题 / 加载失败”：

| 设置项 | 状态 |
|---|---|
| 模型（订阅组） | 显示“本地 DeepSeek 通道”和 DeepSeek 自定义配置 |
| 用量 | 显示“暂无用量数据” |
| 连接应用 | 显示 GitHub / Notion / Google 日历 / Gmail / Slack（标记即将上线，不可点授权） |
| 连接设备 | 显示当前 Windows PC |
| 技能 | 显示 web-research / daily-brief / memory-recall / code-review，可进详情 |
| 连接聊天工具 | 显示微信 / Telegram（已断开），可进详情；真实连接会明确提示暂不支持 |
| 分享链接管理 | 显示“暂无分享链接” |

新增接口：`/v1/model-services/catalog|selection|custom-models/configs`、`/v2/connectors/view`、`/v1/skills(+/:name)`、`/v1/channels(+/status|connect)`、`/v1/devices`、`/v1/pricing/model-option|resets|contact-us|plans|billing`、`/v1/file-links`、`/v1/guides`。fixtures 在 `local-backend/settings-fixtures.mjs`。

**限制**：微信/Telegram 真实连接、连接器 OAuth 授权、真实用量/套餐仍需 Today 云端或渠道凭据，本地只能展示和明确报“不支持”。

## 2026-12-03 夜间补齐

- 设置 13 个分区重新逐项审计：`account/models/usage/connectors/devices/skills/channels/general/shortcuts/startup/share-links/about/support` 全部 `error=false`
- 技能开关实测：`PATCH /v1/skills/:name` 成功，UI 提示“已停用/已启用”
- 自定义模型：`POST /v1/model-services/custom-models`、`/test`、`PUT/DELETE` 已实现（内存态，重启重置）
- 个人资料：`PATCH /v1/users/me`、`PATCH /v1/bff/profile` 可改昵称/头像，保存到 `data/profile.json`
- 实测：技能开关切换提示“已停用/已启用”；联系支持提交后提示“留言已发送”；昵称编辑弹窗正常打开
- 连接聊天工具：真实微信/Telegram 需要云端渠道，无法在本地完成；改为返回空列表，页面显示“暂无可用聊天工具”，不再出现点击后“连接失败”
- 新增空态接口：`/v1/health/*`、`/v1/diaries`、`/v1/day-in-progress/days`、`/v1/tasks/view|summary|heatmap|recommendations`、`/v1/ongoings`、`/v1/phone/calls`
- 证据文件：`dev-runtime-remote` 设置页审计、`_tools/settings-audit.mjs`

## 关于原版抓包

Reqable 代理已配置成功：原版客户端只有在启动时设置 `TODAY_HTTP_PROXY=127.0.0.1:9000` 才会走代理（程序会主动剥离 `HTTP_PROXY/HTTPS_PROXY`）。已抓到 `/v1/client/upgrade` 等未登录请求。抓包转存：

```powershell
$env:TODAY_HTTP_PROXY = "127.0.0.1:9000"
D:\Today CN\versions\7b46d9b9-a395-4fcf-9109-6024a69c01c5\TodayCN.runtime.exe

# 另开终端
node D:\TodayCN-RE\_tools\reqable-dump.mjs --host api.todayai.cn --out D:\TodayCN-RE\_tools\today-api.json
```

但原版客户端当前停在登录页——之前的真实会话已失效（`auth.todayai.cn/api/auth/token` 401），且账号凭据槽被标记为 signed-out。**没有你的手机号验证码，无法恢复真实登录，也就无法抓取需要鉴权的真实响应**。需要你醒来后用正版客户端登录一次，我再继续抓取并对齐。



## 访问控制（动态 IP）

nginx 不再维护固定 IP 白名单。访问控制由后端完成：

- `/api/auth/*` 对公网开放，但必须输入登录码；验证成功后该来源 IP 自动写入 `/opt/today-backend/data/allowed-ips.json`
- `/v1/*`、`/v2/*`、`/memory`、`/ws-ticket` 只允许 `allowed-ips.json` 里的 IP 访问，否则 403
- 同一 IP 10 分钟内错 8 次登录码会被限流（429）
- 更换网络后，打开客户端重新登录一次即可自动加入新 IP；不需要改 nginx

`IP_ALLOWLIST=true` 在 `/opt/today-backend/.env.local` 中开启。

## 与原版客户端共存

原版 `D:\Today CN\TodayCN.exe` 和重建副本之前共用 `%APPDATA%\Today CN`，单实例锁导致一个启动后另一个打不开。现在重建副本的 userData 已隔离：

| 副本 | userData |
|---|---|
| 原版 | `%APPDATA%\Today CN` |
| 远端重建 `dev-runtime-remote` | `%APPDATA%\Today CN RE Remote` |
| 本地重建 `dev-runtime` | `%APPDATA%\Today CN RE Local` |

实测：先启动 `dev-runtime-remote`，再启动 `D:\Today CN\TodayCN.exe`，两个窗口可以同时存在。

如果重新执行 `prepare-runtime.mjs`，需要重新应用隔离（脚本可重复运行）：

```powershell
node D:\TodayCN-RE\_tools\patch-dev-profile.mjs D:\TodayCN-RE\dev-runtime-remote " RE Remote"
node D:\TodayCN-RE\_tools\patch-dev-profile.mjs D:\TodayCN-RE\dev-runtime " RE Local"
```

原版当前停在登录页是因为它自己的真实会话已 401 失效，不是共存问题；用你的手机号+验证码登录即可。

## 真实接口对齐（2026-12-03）

原版客户端登录后，用 Reqable（`TODAY_HTTP_PROXY=127.0.0.1:9000`）抓到了真实响应，并已回填到本地后端：

- `local-backend/real-fixtures.mjs`：真实模型目录（11 个官方 + 4 个自定义供应商）、真实 20 个技能、110 个连接器、3 台设备、Pro 套餐/用量、邀请配置、联系支持分类、真实 Today 页面
- `local-backend/seed/today-pages-real.json`：12-03 的 3 个 Today 批次、17 张卡片
- `local-backend/widget-bundles/real/`：从原版 CacheStorage（`today-tck-bundles-v1`）导出的 **17 个真实 `.tckb`**，hash 校验通过；重建客户端 Today 卡片现在是原版富卡片（图片块 / 问问小猪按钮），不是简化文本卡
- `_tools/dump-cache-bundles.mjs`：通过 CDP 从原版 CacheStorage 导出真实 widget bundle
- `_tools/today-real-api2.json` / `_tools/real/`：原始抓包记录，便于以后继续对照

实测效果：

- 重建客户端 Today 页显示的卡片标题/摘要与原版一致（“小程序四页自测截图 / CFZN 验收材料链 / 公司汇报节奏”）
- 设置里模型、用量（Pro、剩余 100%、1 次重置）、设备（云电脑 / CHEN 在线/离线）、技能（20 个）、连接器（110 个，按办公/金融/学习等分组）、微信已连接、联系支持分类，都与原版一致
- 为避免在本地点出 OAuth 失败，连接器的“连接”动作已禁用（保留目录展示）；微信/Telegram 的真实消息路由仍需 Today 云端

抓包脚本：`_tools/reqable-dump.mjs`；MCP 工具客户端：`_tools/reqable-mcp.mjs`。

## 四页签对照（2026-12-03）

| 页签 | 重建版 | 原版 |
|---|---|---|
| Today | 真实 17 张富卡片（真实 `.tckb`） | 相同 |
| 任务 | 定时任务“每日灵感推荐”+ 6 条“为你推荐” | 相同 |
| 记忆 | “我对 sheep 的了解”+ About-user | 相同 |
| 小猪 | 头像/昵称/陪伴天数；动态为空态 | 相同（原版也是“还没有动态”） |

记忆页之前失败的根因：真实 feature flags 启用了 WebDAV 记忆读取，浏览器对 `PROPFIND /memory` 的 CORS 预检要求 `Access-Control-Allow-Methods` 包含 `PROPFIND`；已补上。

任务页之前为空：真实 automation 项缺少 `expired/systemType/guide` 字段，客户端 schema 解析失败；已补齐，并补了 6 条推荐模板。

## 编辑早晚报 & 健康记忆（2026-12-03）

- 早晚报偏好：接入了真实抓包
  - `GET /v2/today-pages/briefs/preferences`
  - `PUT /v2/today-pages/briefs/:id/preference`（早/晚，text/baseVersion/saveId）
  - `PUT /v2/today-pages/briefs/:id/enabled`
  - `PUT /v2/today-pages/briefs/:id/schedule`
  - `GET /v2/today-pages/briefs?kind=morning_brief|evening_brief`
  - 重建客户端“编辑早晚报”弹窗已和原版一致：早/晚 tab、内容偏好、4 个建议 chip、推送开关、推送时间、保存
  - 保存接口已用 PUT 实测，文本/版本会更新
- 记忆页健康：`/v1/memories/overview` 的 `enableHealth` 之前写死 false，健康卡被隐藏；已改为 true，记忆页现在显示“健康”卡片
- 健康页数据已改用原版真实响应：
  - `GET /v1/health/overview`：原账号 `metricCount=0`、`enableHealthReport=false`，睡眠/静息心率/HRV/步数都是空数据（所以显示 `--`）
  - `GET /v1/health/connectors`：真实 Apple Health / WHOOP / Oura 列表；Apple Health `platforms=["ios"]`、`connectable=false`（Windows 客户端本身不可连接），WHOOP `comingSoon=true`
  - 原版云端返回的就是这个状态；要出现真实数值必须先在 iPhone/HealthKit 或 Oura/WHOOP 云端完成连接
- **本地健康演示数据**：设置 `HEALTH_DEMO=true` 后，健康页会显示示例值（睡眠 7h、静息心率 56、HRV 48、步数 9842），Apple Health 标为已连接（描述带“本地演示数据”）。这是为了验证 UI 链路，**不是真实 HealthKit 数据**；删掉该环境变量即恢复原版空数据状态。

## 设置项实测

| 功能 | 结果 |
|---|---|
| 昵称修改 | `PATCH /v1/users/me` 200，UI 立即更新并提示“昵称已更新”；已改回 sheep |
| 模型切换 | `PUT /v1/model-services/selection` 200，选中态切换；已切回 DeepSeek |
| 通知开关 | 开关可切换并保持，已恢复开启 |
| 技能开关 | `PATCH /v1/skills/:name` 200，提示已启用/已停用 |
| 联系支持 | 提交后提示“留言已发送” |
| 连接应用 | 展示 110 个真实连接器；卡片不可点，避免 OAuth 失败 |
| 用量重置 | 显示真实 1 次可用；未实际消耗（本地没有真实计量） |
| 微信连接 | 显示真实已连接状态；未测试断开，避免破坏真实绑定 |



### Apple Health 本地导入通道

Windows 桌面端本身不能直接连 Apple Health（原版文案：请下载 iPhone 版 Today App 以连接 Apple Health）。为了有一个真实的本地数据入口，新增：

```powershell
# iPhone：健康 App → 头像 → 导出所有健康数据 → 得到 export.zip
# 解压后找到 apple_health_export/export.xml
node D:\TodayCN-RE\_tools\import-apple-health.mjs D:\path	o\export.xml
```

脚本会解析步数、睡眠、静息心率、HRV，写入 `local-backend/data/health-import.json`；重启后端后健康页直接显示这些真实数据（优先于 HEALTH_DEMO 示例）。

## 客户端

远端副本已构建：

```
D:\TodayCN-RE\dev-runtime-remote
```

- `resources/app` 是远端构建（`apiBaseUrl=https://ai.xiaodaiyang.top`）
- `resources/web-runtimes/prod.asar` 已替换为远端版（原版保留 `.shipped`）
- `todayDesktopUpdateEnabled=false`，避免官方 1.28.2 覆盖

启动（避开本地实例端口）：

```powershell
D:\TodayCN-RE\dev-runtime-remote\TodayCN.runtime.exe --remote-debugging-port=9333 --inspect=9334
```

登录：任意大陆手机号 + 登录码（`D:\TodayCN-RE\.secrets\login-code.txt`）。

本地环境仍可用：`D:\TodayCN-RE\dev-runtime` 继续指向 `127.0.0.1`。

## 注意

- 服务器 `.env.local` 含 DeepSeek Key，仅 root/today 可读；不要提交、不要外发。
- 公网 API 依赖“登录码 + 动态 IP 白名单”；`allowed-ips.json` 丢失后重新登录一次即可。
- 腾讯云安全组只放行 80/443，不要放行 8787/8788（后端只监听 localhost）。

## 账号密码登录（2026-12-03 完成）

登录方式已从“手机号 + 登录码”改为“账号 + 密码”：

- 账号：`sheep`
- 密码：`[REDACTED]`（6 位，沿用验证码输入组件）
- 登录页前缀显示“账号”，输入框保留字母；不再拼接 `+86`
- 服务端会去掉可选的 `+86` 前缀；`LOCAL_ACCOUNT` / `LOCAL_PASSWORD` 在 `/opt/today-backend/.env.local`
- 原生校验已放宽：`recovered/desktop/dist/app/main/index.js` 与 `dev-runtime-remote/resources/app/dist/app/main/index.js` 的 `normalizePhoneNumber` 支持字母账号
- 实测远端：退出登录 → 输入 `sheep` → 下一步 → 输入 `[REDACTED]` → 进入 `/today` 成功

## 健康数据手动录入（2026-12-03 完成）

- 健康页右下角新增“＋ 录入健康数据”按钮（preload 注入，仅 `/health` 显示）
- 桌面端点按钮调用 `WebExtendedAPI.shell.openExternal` 打开：
  - 远端：`https://ai.xiaodaiyang.top/health-entry`
  - 本地：`http://127.0.0.1:8787/health-entry`
- 表单支持睡眠/静息心率/HRV/步数/日期，提交写入后端 `data/health-import.json`；健康页优先显示导入数据
- 已实测远端页面 200、表单标题“手动录入健康数据”；未写入测试数据，保持用户真实空态

## 自定义 MCP（2026-12-03 完成）

设置 → 连接应用 → `+` 添加自定义 MCP 的主流程已经可用：

- `POST /v1/mcp-servers/probe` 真实执行 MCP `initialize` / `tools/list`，兼容 SSE
- 创建、修改、删除、图标、认证方式、inventory refresh、operations 轮询、连接器详情均已实现
- 服务器写入 `data/mcp-servers.json`，重启后保留
- 实测 `https://mcp.deepwiki.com/mcp`：探测到 3 个工具，创建成功，详情页显示 DeepWiki 与“重新连接 MCP”
- 测试用的 DeepWiki 条目已删除，未留给用户
- 聊天工具调用已接入（2026-12-03）：
  - 每条消息会把所有可用 MCP 工具注入 OpenAI `tools`，模型返回 `tool_calls` 后由后端执行 MCP `tools/call`，结果回填后再生成最终回答，最多 4 轮
  - 支持任意 OpenAI 兼容模型：默认 DeepSeek，可用 `CHAT_BASE_URL/CHAT_API_KEY/CHAT_MODEL`，或用 `CHAT_PROVIDERS` JSON 按设置中的模型 optionId 映射供应商
  - 认证支持 Bearer/API key header/自定义 header，凭据保存在 `/opt/today-backend/data/mcp-credentials.json`（接口不返回明文）；OAuth 流程尚未完整实现
  - 远端实测：临时添加 `https://mcp.deepwiki.com/mcp`，模型自动调用 `read_wiki_structure` 回答 `facebook/react` 的章节；测试条目已删除

## QwenPaw 评估

`_tools/QwenPaw` 已克隆并看过其 `plugins/protocol/mcp`：它是 Python 3.11+ 的个人助理运行时，MCP 客户端是 Python 插件，不能直接作为 Node 依赖嵌入。已借鉴其 MCP 交互方式，在本项目 Node 后端实现了等价的 Streamable HTTP MCP 探测/管理；没有引入 QwenPaw 运行时。

## 连接应用修复（2026-12-03 晚）

- 修复“点开任意连接器就显示无法加载”：`GET /v1/connectors/:id`、`authorization-notice`、`connection`、`credential-form`、`accounts`、`credentials`、`oauth/start|status` 均已实现
- 8 个连接器支持本地 Token/Key 直连并接入聊天工具：腾讯地图、Notion、Todoist、Linear、Slack、GitLab、Airtable、Figma
  - 凭据保存在 `/opt/today-backend/data/connector-credentials.json`，接口不回显
  - 验证通过后设置页轮询 `/connector-status` 自动刷新
  - 聊天 function calling 会自动带上这些连接器的工具
- 其余云端连接器显示“即将开放”，不会再出现加载失败或假装已连接
- 微信/Telegram 已从“已连接”改为 `disconnected`；本地版没有微信消息桥，点击连接会明确提示
- 本地系统连接器（Windows 桌面/文稿/下载/命令行）保持设备授权流程，不再统一置为 comingSoon

## 微信消息桥（2026-12-03）

- 后端新增 `/bridge/wechat/register|inbound|heartbeat|status` 和 `/wechat-bridge` 说明页
- 桥接器在线时微信状态变为 connected，并把消息交给小猪生成回复；离线自动断开
- 远端已用 `mock-bridge.mjs` 实测：注册成功、模型回复成功、`/v1/channels` 显示 connected，测试后已断开
- 真实微信侧仍需适配器：当前机器是微信 4.1.15，常见开源 hook 只覆盖 3.9.x；个人微信无官方 API
- 新增微信公众号回调 `/bridge/wechat/official`：GET 签名校验、POST 明文 XML、同步回复；配置 `WECHAT_OFFICIAL_TOKEN/APPID/SECRET` 后用客服消息 API 异步回复
- 公众号服务器验证通过后微信自动显示已连接；公众号只能和关注者对话
- 微信公众号已接入：小呆羊智能科技（AppID `wx7679cfd43e53b32f`），服务器 URL `https://ai.xiaodaiyang.top/bridge/wechat/official`
- 微信平台 GET 校验已通过，`verifiedAt` 已写入；当前明文模式，实测收到文本消息并返回 DeepSeek 回复
- 安全模式 AES 解密/加密已实现并单独测试通过
- `/bridge/wechat/official` 和 `/MP_verify_*.txt` 已加入 IP 白名单例外，允许微信服务器访问
- 未接入个人微信适配器时，微信走公众号通道；公众号只能和关注者对话

