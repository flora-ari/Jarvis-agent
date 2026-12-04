# WeChat Bridge

把微信 ClawBot、Today 后端与 OpenClaw 连接起来。

## 组成

- `openclaw-sidecar.mjs`：本机 sidecar，轮询 Today 后端、启动 OpenClaw 登录、上传二维码、上报状态、启动微信通道
- `today-mcp-server.mjs`：Today MCP server，向 OpenClaw 暴露用户资料、记忆、任务、简报、健康、连接器工具
- `http-adapter.mjs`：通用 HTTP 适配器，可接其他微信自动化实现
- `mock-bridge.mjs`：本地测试

## 启动

```powershell
node openclaw-sidecar.mjs
```

配置 `openclaw-sidecar.env`（不提交）：

```env
TODAY_BACKEND=https://YOUR_DOMAIN
OPENCLAW_BRIDGE_SECRET=...
OPENCLAW_BIN=D:\nodejs\openclaw.cmd
```

## ClawBot 绑定

1. 在 Today 客户端：设置 → 连接聊天工具 → 微信
2. 点击“连接”
3. 扫描弹窗中的 ClawBot 二维码
4. 绑定成功后状态变为“已连接”

## 后端桥接协议

- `POST /bridge/wechat/register`
- `POST /bridge/wechat/inbound`
- `POST /bridge/wechat/heartbeat`
- `GET /bridge/wechat/status`
- `DELETE /bridge/wechat`

桥接器在线时，`/v1/channels` 的微信状态显示为已连接。

## Today MCP

注册到 OpenClaw：

```bash
openclaw mcp add today \
  --command "D:\nodejs\node.exe" \
  --arg "D:/TodayCN-RE/wechat-bridge/today-mcp-server.mjs" \
  --cwd "D:/TodayCN-RE/wechat-bridge" \
  --env TODAY_BACKEND=https://YOUR_DOMAIN \
  --no-probe
```

工具包括：

- `today_profile`
- `today_memories_list` / `today_memory_search` / `today_memory_save` / `today_memory_delete`
- `today_knowledge_base`
- `today_page` / `today_tasks` / `today_briefs` / `today_health` / `today_connectors`
- `today_create_task` / `today_update_task`
- `today_connector_tools` / `today_call_connector`
- `today_record_chat`

## 主动消息

OpenClaw cron 可投递到绑定的 ClawBot：

```bash
openclaw cron add --name "早间简报" --cron "0 8 * * *" --tz Asia/Shanghai \
  --session main --channel openclaw-weixin --to "<peer-id>" \
  --message "生成今天的早间简报" --announce
```

## 说明

- 个人微信自动化需要支持当前微信版本的适配器；不保证所有版本可用
- 公众号回调仅作为独立可选通道
