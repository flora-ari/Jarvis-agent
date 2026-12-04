# TodayCN 重建工程 — 全流程闭环测试报告

测试时间：2026-12-02 13:40–14:12
测试对象：`D:\TodayCN-RE\recovered\desktop`（从安装包重新生成的源码工程）
运行环境：`D:\TodayCN-RE\dev-runtime`（安装版 Electron 43.8.3 运行时 + 重建后的 app）

## 结论

**通过。** 从源码重新构建的桌面端可以稳定启动、恢复账号、加载内嵌 Next.js Web 应用、执行真实 API/WebSocket 流量，并能优雅退出；重复启动 5 次均成功。

## 测试矩阵

| # | 测试项 | 操作 | 结果 |
|---|---|---|---|
| 1 | 源码再生成 | `resolve-modules.mjs` + `assemble-desktop.mjs` | 975 个文件，0 unresolved |
| 2 | 源码构建 | `node build.mjs` | main 9.2 MB / preload 553 KB / host 1.46 MB，0 error |
| 3 | 运行副本准备 | `prepare-runtime.mjs` | `resources/app` 换入新构建，原 `app.asar` 保留为 `.shipped` |
| 4 | Cycle 1 启动 | 运行 `TodayCN.runtime.exe` | 窗口标题 Today；`local session restored: record=present`；`private Web runtime ready`；平台宿主进程存活 |
| 5 | 数据面 | 观察日志/网络 | 登录 token、unread-status、scheduled-actions、registry/devices、ws-ticket、ws、latest.yml 均成功 |
| 6 | 更新检查 | 自动触发 | `Update for version 1.28.1 is not available (latest: 1.28.1)`，`desktop_update_phase_completed_v2 result=success` |
| 7 | UI 交互 | 点击 Today / 任务 / 记忆 / 小猪 | 四个页签均正常切换并渲染数据（任务推荐、记忆摘要、小猪动态/日记） |
| 8 | 关闭窗口 | WM_CLOSE | 窗口隐藏、驻留托盘（产品既定行为），无崩溃 |
| 9 | Cycle 2 重启 | 再次启动 + `--inspect` | 会话恢复、Web runtime ready；`app.quit()` 后 0 进程，退出码 0 |
| 10 | 源码改动闭环 | 在 `src/main/index.js` 加 marker → 构建 → 运行 | 运行时写出 `marker-proof.txt` 且日志出现 `[recovery-verify] marker-20261202-A1` |
| 11 | 还原与干净构建 | 删除 marker → 重建 | 构建产物中 marker 出现 0 次 |
| 12 | Cycle 4/5 干净冒烟 | 干净产物再启动 | 两次均 ready，`web_console_message` 错误 0，优雅退出 0 进程 |
| 13 | 原安装完整性 | 比对 mtime | `D:\Today CN\TodayCN.exe`、`app.asar` 仍为 2026-11-27，未被修改 |

## 证据

- UI：`dev-runtime/verify-cycle1-ui.png`、`verify-cycle1-tasks.png`、`verify-cycle1-memories.png`、`verify-cycle1-xiaozhu3.png`、`verify-final-clean2.png`
- 日志：`C:\Users\Administrator\AppData\Roaming\Today CN\logs\client.ndjson`
- 源码改动证据（已清理）：`dev-runtime/marker-proof.txt`（测试时生成，内容 `marker-20261202-A1`）

## 说明

1. 合成鼠标点击需要先把窗口置于前台（`SetForegroundWindow`），否则部分点击不会生效；这是测试工具的行为，不是应用问题。
2. 关闭主窗口后应用驻留托盘属于产品设计；完整退出请走托盘退出或系统退出。
3. 测试期间未发送新的 AI 对话消息，避免对真实账号产生额外调用；聊天区已由真实历史/接口数据渲染，已证明端到端数据链路。

## A 方案本地后端复测（2026-12-02 晚）

在 `local-backend` 运行、`prod.asar` 指向 `127.0.0.1` 的条件下，用干净启动的 `TodayCN.runtime.exe` 逐页签验证：

| 页签 | 结果 | 证据 |
|---|---|---|
| Today | 8 张真实卡片正常渲染（标题+摘要），无“加载卡片遇到问题” | `dev-runtime/local-today4.png`、`final-today2.png` |
| 任务 | 列表空态正常，右上“创建定时任务”可进入创建页 | `dev-runtime/final-tasks2.png` |
| 记忆 | “我对 sheep 的了解”正文 + About-user 1 项 | `dev-runtime/final-memories2.png` |
| 小猪 | 头像/陪伴天数/动态、日记页签正常，动态为空态 | `dev-runtime/final-agent2.png` |

创建定时任务页显示三条快捷指令（晨间简报 / 周回顾 / 月报），见 `dev-runtime/local-task-create6.png`。

期间修复：
- `PROPFIND /memory` 处理函数内局部变量 `res` 遮蔽 HTTP response，导致 `res.writeHead is not a function`（500）。
- `/v2/tasks` 改为客户端期望的 `{success,code,message,data:{items,paging}}`，修复小猪动态“无法加载你的任务”。
- 新增 `/v1/tasks/templates/types|daily|work`、`/v1/composer/suggestions`。
- `_tools/make-widget-bundles.mjs` 为 8 个恢复出的 widget 生成本地 `.tckb`（`defineManifest` 需 `layout` 字段），并回填 hash，Today 卡片恢复渲染。

剩余：`GET /v1/tasks/new` 仍 404，但创建页可正常打开；尚未实现真正提交定时任务。
