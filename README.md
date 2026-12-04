# TodayCN 源码重建工程（D:\TodayCN-RE）

从仅有的安装包（`D:\Today CN`，v1.28.1）逆向恢复出的可编辑工程。原始 commit：`63bdcb3901cf54f83828b8459e0d03cf70d3fed3`。

## 一句话结论

- **桌面端（Electron 主进程 / preload / web runtime host）：已恢复为 975 个可编辑 ES 模块、约 14.5 万行代码，能重新构建并实际运行。**
- 2026-12-02 已在本机 `D:\TodayCN-RE\dev-runtime` 启动验证：应用进入 Today 主界面，账号会话恢复、更新检查、Socket 通知、工具授权、内嵌 Next.js Web runtime 全部正常。
- **Web 端（Next.js 渲染层）：只能恢复到“路由骨架 + 反压缩构建产物 + 配置”，原始 TSX 源码已随 minify 丢失，需要按骨架重写。**

## 目录

```
D:\TodayCN-RE\
├─ recovered\desktop\        重建的桌面端工程（主力交付物）
│  ├─ src\                   975 个源文件（app / modules / utils / preload / main）
│  ├─ packages\              client-node-adapter / platform-interface / api-client / socket ...
│  ├─ dist\pages\            安装包内已构建的渲染页面（原样保留）
│  ├─ build.mjs              esbuild 构建脚本
│  ├─ scripts\prepare-runtime.mjs  生成可运行开发副本
│  └─ RECONSTRUCTION.md      方法与保真度说明
├─ recovered\web\            Web 端恢复骨架
│  ├─ apps\web\src\app\**    129 条路由对应的目录与占位文件
│  ├─ apps\web\.recovered\   反压缩后的服务端/客户端 chunk（参考用）
│  ├─ apps\web\public\       静态资源
│  ├─ apps\web\next.config.recovered.json
│  └─ RECONSTRUCTION.md
├─ recovered\desktop-modules\  自动生成的模块化源码（assemble 前的中间产物）
├─ recovery\                 asar 解包、切分、符号表、导入图等中间数据
├─ _tools\                   逆向工具链（asar 解包、bundle 切分、符号还原、字符串比对等）
├─ app-asar\                 app.asar 原始解包
├─ web-prod\                 prod.asar 原始解包
└─ dev-runtime\              可运行的开发副本（安装版运行时 + 新构建的 app）
```

## 立即运行

```bash
cd D:\TodayCN-RE\recovered\desktop
npm install
npm run build
node scripts/prepare-runtime.mjs
D:\TodayCN-RE\dev-runtime\TodayCN.runtime.exe
```

`prepare-runtime.mjs` 会把安装版运行时复制到 `dev-runtime`（首次），并用重建后的 `dist/` 替换 `resources/app`；原 `app.asar` 保留为 `app.asar.shipped`。

## 验证证据

- `D:\TodayCN-RE\VERIFICATION.md`：全流程闭环测试报告（5 次启动、UI 四页签、优雅退出、源码改动生效、原安装未改动）
- `D:\TodayCN-RE\dev-runtime\screen13.png`：运行中的 Today 主界面（聊天 + Today 卡片）
- `D:\TodayCN-RE\dev-runtime\verify-final-clean2.png`：干净构建的最终冒烟截图
- `C:\Users\Administrator\AppData\Roaming\Today CN\logs\client.ndjson`：运行日志（Update 检查、Socket presence、工具授权等）
- 构建产物：`recovered/desktop/dist/app/main/index.js`（9.2 MB）、`dist/preload/desktop.cjs`、`dist/app/web-runtime-host.cjs`

## 工具链（可复用于以后的版本）

| 脚本 | 用途 |
|---|---|
| `_tools/asar-extract.mjs` | 零依赖 asar 解包 |
| `_tools/split-concat.mjs` | 按 `CONCATENATED MODULE` 注释切分 rspack bundle，保留原始路径 |
| `_tools/analyze-recovered.mjs` | Babel 解析 + 自由变量统计 |
| `_tools/build-symbolmap.mjs` | 全局符号归属表 |
| `_tools/resolve-modules.mjs` | 还原 import/export、外部包映射、`__webpack_require__` 映射 |
| `_tools/assemble-desktop.mjs` | 组装工程 + 恢复被 webpack 擦除的副作用 import |
| `_tools/compare-strings.mjs` | 构建产物字符串覆盖率校验 |
| `_tools/build-web-skeleton.mjs` | 生成 Web 端路由骨架 |

## 重要限制（请务必了解）

1. **页面源码没有恢复**：`dist/pages/**` 是压缩后的构建产物，只能运行、不能直接改源码。需要改页面时，参考 `app-asar/dist/pages/*/static/js/index.js`（已反压缩）重写。
2. **Web 端没有原始 TSX**：`.next` 是 minify 产物，路由/配置/资源已恢复，业务组件需重写。
3. **命名可能有 webpack 去重前缀**（如 `base_RuntimeEnvironment`），语义不变。
4. **依赖版本**来自 bundle 内嵌 pnpm 路径；`package.json` 已按实际版本锁定。
5. **无源码远程备份**：已确认当前 GitHub 账号下没有该仓库，无法直接 clone。

## 下一步建议

1. 逐项跑通桌面端关键流程（登录、窗口、录制、更新检查），把运行报错反馈给我，我按 import 链修正。
2. Web 端优先重写 `packages/api-client` 的 zod schema（`.recovered/server/chunks/packages_api-client_src_generated_zod_gen_ts_*.js` 中有完整定义）和 `src/lib`。
3. 建立 git 仓库并尽快推到远端，避免再次丢失。
