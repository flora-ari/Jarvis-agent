# 从原版迁移到重构版

## 先区分两个窗口

现在机器上可以同时运行两个客户端：

| 窗口标题 | 程序 | 后端 |
|---|---|---|
| `Today` | `D:\Today CN\TodayCN.exe`（原版） | `api.todayai.cn`（原云端） |
| `Today · 重构版` | `D:\TodayCN-RE\dev-runtime-remote\TodayCN.runtime.exe` | `https://ai.xiaodaiyang.top`（我们的后端） |

桌面快捷方式：`D:\Desktop\Today 重构版.lnk`。

原版和重构版共用同一个应用名，任务栏很容易点错。重构版启动后窗口标题带“· 重构版”，请以这个为准。

## 已经迁移/还原的内容

这些数据此前已经从原版客户端和真实抓包中导入：

- 账号资料：昵称、头像、小猪人设、用户画像
- 聊天历史：主会话真实消息（从原版 IndexedDB 导出）
- Today 页面：真实 3 个批次、17 张卡片、真实 `.tckb` bundle
- 任务/自动化：真实定时任务、推荐模板
- 记忆：`About-user`、`我对 sheep 的了解`、健康卡片开关
- 设置 fixtures：模型目录、Pro 用量、技能 20 个、连接器 110 个、设备 3 台、微信/Telegram 状态等真实响应
- 早晚报偏好、联系支持分类、邀请配置

## 本地参数迁移脚本

`_tools/migrate-local-settings.ps1` 会把不涉及云端鉴权的本地状态从原版 userData 复制到重构版：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File D:\TodayCN-RE\_tools\migrate-local-settings.ps1
```

复制内容：

- `tool-authorizations-v2`：Windows 桌面/文件/命令行的本地授权状态
- `main-window-size-preference.json`：窗口尺寸

不会复制：

- `account-credentials.*`：原版云端账号令牌，指向 `api.todayai.cn`，复制过来会让重构版去连原云端
- `Local Storage/IndexedDB` 整体目录：两边数据库结构相同但会话/缓存不同，直接覆盖会破坏重构版状态。需要的数据已经通过 `local-backend/seed/` 导入

## 不能迁移的部分

以下状态绑定在原版 Today 云端，无法迁移到我们的后端：

- 原版登录会话/OIDC token
- 微信连接（Today 云端消息桥）
- 飞书/钉钉/企业微信/Google/腾讯文档/会议等 OAuth 授权
- 原版云端套餐/用量计量

原因：这些 token 是发给 `api.todayai.cn` 的，只有 Today 云端能刷新和使用；我们的后端没有对应应用密钥。重构版必须重新用我们自己的方式登录/连接。

## 连接器迁移现状

- 8 个连接器已支持本地 Token/Key：腾讯地图、Notion、Todoist、Linear、Slack、GitLab、Airtable、Figma
- 其余需要 OAuth 应用的连接器显示“即将开放”，不会假装连接
- 微信/Telegram 显示 `disconnected`，不再回放原版的假“已连接”

## 验证“重构版没有连原版”

- 重构版主进程 prod 配置：`apiBaseUrl = https://ai.xiaodaiyang.top`
- Web runtime 的 API/WS 地址已全部替换为 `ai.xiaodaiyang.top`
- 在重构版点微信连接，请求是 `POST https://ai.xiaodaiyang.top/v1/channels/wechat/connect`，后端返回 400（本地不支持），不会打开原版授权页
- 原版的请求仍然走 `api.todayai.cn`；两边日志可以区分

## 原版域名/遥测残留清理（2026-12-03）

重构版启动后检查 `performance.getEntriesByType('resource')`，确认只访问：

- `today-desktop.localhost`（本地 Next runtime）
- `ai.xiaodaiyang.top`（我们的后端）

已清理的残留：

- Web runtime 里硬编码的 Sentry DSN `sentry.todayai.cn` 和默认 DSN
- 主进程 `PACKAGED_SENTRY_DSN`、`POSTHOG_TOKEN_PROD`、`PACKAGED_POSTHOG_HOST`
- PostHog 请求被改写到 `/__disabled_posthog`，不会访问 `posthog.todayai.cn`

原版 `D:\Today CN` 本身没有改动，它仍然会连 `api.todayai.cn`，这是正常的。

