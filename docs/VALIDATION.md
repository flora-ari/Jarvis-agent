# 验证记录

更新日期：2026-12-04。

## 本轮结论与范围

当前项目的启动准备、无需手机号的本地账号密码登录及本地 API/WS 认证链已通过本轮检查。登录页沿用原版视觉语言；主界面、导航、卡片和聊天区的样式资源未改。

这不是全部产品功能或原云服务的验收。模型对话、微信、连接器等不因登录通过而自动视为可用。

## 源仓库完整性核对

- 来源：用户指定 `xiaodaiyang/Today-RE-V1/main`，本轮 fetch 得到 `5a4b1f85154ef0c962d51d07d4c10d1b9d98ed69`。
- 本地原始 HEAD：`bb641aec431eca195666344d067a47b7e138b9fe`，包含上述提交及后续文档、测试数据清理和环境模板提交。
- 未发现当前 Git 已跟踪文件在工作目录丢失。seed、测试夹具差异属于已提交清理，不是漏拉；没有盲目恢复这些数据。
- 来源该提交也未提供 `desktop/tsconfig.json` 和 Web 根 workspace 配置；重新拉取不能补出不存在的构建配置。
- 外壳、Native Host、Web runtime ASAR 与已恢复的预构建页面不随 Git 上传。验证使用本机当前项目已有运行资源，不声称可仅凭源码重建全部上游二进制。

## 最终检查

| 检查 | 结果与证据边界 |
| --- | --- |
| 桌面统一回归 | `npm --prefix desktop run test:startup` **37/37** 通过，无跳过。覆盖准备路径/资源/回滚、本地模式、凭据契约、真实 WEI 委托、日志抑制、Unicode、压缩响应及隐藏窗口就绪。 |
| 后端认证与 fixture | 两个 `node:test` 文件合计 **23/23** 通过，无跳过。真实 HTTP/WS，合成凭据、临时端口与数据。 |
| 桌面构建与准备 | main、preload、Web runtime host 构建通过；从仓库根准备当前 `desktop/dev-runtime/` 成功，保留旧 app，生成副本启用 local mode 并关闭更新。 |
| 真实 GUI 错误密码 | 实际页面提交到 username 路由返回401，页面显示错误，账号仍 signed-out；不是单纯模拟按钮。 |
| 真实 GUI 正确登录 | username200 → token/session/profile200 → 桌面 snapshot 为 signed-in → 导航 `/today`。未伪造账号状态或直接塞入 token。 |
| renderer 实际本地请求 | 登录后的真实 WebContents 向编译 API origin 发起请求，实际到达临时本地 API，返回与桌面 snapshot 一致的用户。 |
| 实际桌面 WS | 临时后端收到 `/ws` 连接及 `device.hello`，并观察到 `client.status`；不是只有服务端 WS 单测。 |
| 原版风格预览 | 实机截图及 computed styles 已核对：蓝—灰—浅杏渐变、双白点、32px/400 居中标题、360px 表单、56px 白色胶囊输入及圆形箭头。仅替换账号/密码控件，无视觉重设计。 |
| 清理与恢复 | 最终 GUI 的临时 metadata 已逐字节恢复，测试自有进程树、临时后端及拒绝代理均已停止，无密码日志泄漏。 |
| 配置编码 | 本机 ignored `.env.local` 的 BOM-only 修复已验证：仅删除首三字节，其余字节相同，Node 能识别标准变量名。私有配置不入 Git。 |

最终完整 GUI 本地证据为 `diagnostics/integration/run-0gSRIT/result.json`；视觉预览为 `run-LuUlPL`。这些运行目录被 Git 忽略，不作为源码上传。旧失败记录保持失败状态，不重标为通过。

## 认证安全回归与复核

唯一 HTTP 契约是 [`contracts/local-auth.schema.json`](../contracts/local-auth.schema.json)：POST `/api/auth/sign-in/username`，仅 `{username,password}`；不要求手机号、SMS 或原云授权。复用现有不透明会话、JWT、身份一致性和本地加密存储链。

- 新凭据 RPC 的真实 WEI 代理已补齐；方法整次日志与 RPC 快照排除凭据通道。
- 密码不 trim，用户名仅 trim 两端，前后端 Unicode code-point 长度一致；原手机号/验证码规则不放宽。
- 本地密码入口以实际 socket peer 共享失败预算，不能靠更换转发头或旧别名绕过限流。
- 已配置本地凭据时，认证交换及 opaque session 授权要求当前配置世代的密码证明；旧匿名会话保留记录但不能升级，需重新登录。相同配置重启可续用，凭据配置改变使旧证明失效。
- 证明 sidecar 使用独占临时文件、flush 和原子 rename；故障注入验证写失败保留旧数据、不发成功 Cookie。
- 已配置本地凭据时默认保护 API/WS；仅显式 `REQUIRE_AUTH=false` 退出该保护，供有意识的隔离开发使用。未配置凭据的旧开发兼容模式仍存在。
- Opus high 代码复核通过；独立安全复核的两项原 finding 均已复核为 resolved。结论只覆盖此次边界，不是全仓安全保证。

## 已知限制

- `typecheck` 初查因缺少 `tsconfig.json` 报 TS5058；未将其报为通过，未创建宽松空配置掩盖问题。
- 工作区可进入并渲染原版界面/个性化弹窗，但本轮没有证明首页全部业务加载完成；隔离环境中存在头像资源加载失败及非核心遥测请求。不得把 GUI 认证通过等同于所有卡片、聊天与外部功能通过。
- 没有使用真实用户凭据、既有私有会话或模型密钥；测试凭据合成，data 临时，身份展示使用源码内置 fixture，不读取生产数据。
- JavaScript 请求拦截不是原生子进程的操作系统网络沙盒；外部资源尝试由测试环境阻断，不宣称不存在任何尝试。
- 本轮 GUI 清理使用测试拥有的进程树定向强制停止，不代表优雅退出通过。
- 已有访问 JWT 遵循原有过期策略；本轮没有建立全局即时 JWT 撤销机制。
- 原应用 REA/Craft 证据与提取物只保存在本机忽略目录；静态分析不代表原应用实时运行或完整业务等价。

## 复现命令

在仓库根目录执行：

```powershell
npm --prefix desktop run test:startup
```

```powershell
node --test diagnostics/backend-startup/local-auth.test.mjs diagnostics/backend-startup/backend-fixture.test.mjs
```

```powershell
npm --prefix desktop run build
```

```powershell
node desktop/scripts/prepare-runtime.mjs
```

以下仅用于受控 GUI 验收：需已有完整本地运行资源，脚本暂存/恢复测试副本入口，使用临时后端与合成凭据，不是常规启动器。

```powershell
node diagnostics/integration/full-startup-smoke.mjs --local-auth
```
