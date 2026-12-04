# Today 桌面端源码重建说明

## 来源
- 安装包：`D:\Today CN\versions\7b46d9b9-a395-4fcf-9109-6024a69c01c5\resources\app.asar`（43.8 MB）
- 应用版本：1.28.1（build 2000315）
- 原始 commit：`63bdcb3901cf54f83828b8459e0d03cf70d3fed3`
- 运行时：Electron 43.8.3 / Chrome 150
- 构建工具：rspack（webpack 兼容），主进程 bundle **未压缩**，保留注释、类名与原始模块路径

## 恢复方法（可复现）
1. 自写零依赖 asar 解包器解出 `app.asar` 与 `web-runtimes/prod.asar`。
2. 解析 rspack bundle 的 `__webpack_modules__` 表，按 `// CONCATENATED MODULE: <path>` 注释切分，得到 1718 个原始模块（含 node_modules），其中业务源码：
   - `./src/**` 413 个
   - `../../packages/**` 514 个（client-node-adapter、platform-interface、api-client、socket、utils 等）
3. 用 Babel 做作用域分析：每个文件的顶层声明 → 全局符号归属表；把 scope-hoisting 造成的跨文件自由变量还原为 `import`，外部依赖（node 内建、electron、zod、lodash-es、inversify、tslib、sentry、posthog、archiver、vscode-jsonrpc、motion-dom 等）按 bundle 中的外部模块映射回包名。
4. 对 `__webpack_require__(id)`（397 处）按模块 id 映射回真实包。
5. 生成 975 个独立 ES 模块，`export { ... }` 导出全部顶层符号；用 esbuild 完整打包验证。

## 目录
```
src/
  app/               桌面主进程业务（DesktopMainApp、窗口外壳、web runtime、更新、录制等）
  modules/           调试 API、错误页、日志上传、会议提醒等
  utils/             node 网络、错误处理、公共可执行文件等
  consts/            常量与构建期注入配置
  preload/           preload 入口（contextBridge / WebPeerManager）
  main/              Electron 入口（index、crash monitor、early-launch）
packages/
  client-node-adapter/   核心 Node 适配层（账号、日志、socket、偏好、录制、工具权限…）
  platform-interface/    跨进程 bridge 协议与类型
  api-client/            生成的 API 客户端 + zod schema
  socket/ realtime-contract/ utils/ vars/ ...
dist/pages/          渲染层页面（安装包内已构建产物，原样保留）
```

## 构建
```bash
npm install
npm run build        # esbuild → dist/app/main/index.js, dist/preload/desktop.cjs, dist/app/web-runtime-host.cjs
npm run prepare:runtime  # 复制一份安装版运行时到 D:\TodayCN-RE\dev-runtime 并换入新构建
# 然后运行 D:\TodayCN-RE\dev-runtime\TodayCN.runtime.exe
```

## 保真度与已知限制
- **高保真**：`src/**`、`packages/**` 的代码逻辑、字符串、常量、类/函数体与安装包一致；命名可能带有 webpack 去重前缀（如 `base_RuntimeEnvironment`），但语义未变。
- **medium**：部分 webpack 去重别名通过“后缀匹配 + 路径相近”推断（如 `runtime_asInterfaceError → asInterfaceError`），建议运行时报错时优先检查 import。
- **未恢复**：TypeScript 类型定义（构建时被擦除，仅剩运行时装饰器元数据）、渲染页面源码（pages 为压缩后的独立 bundle，已原样保留构建产物）。
- `dist/pages/**` 是构建产物而非源码，修改页面需要另行逆向（可参考 `app-asar/dist/pages/*/static/js/index.js`，已反压缩）。
- 依赖版本来自 bundle 内嵌的 pnpm 路径（zod 4.4.3、inversify 8.2.3、tslib 2.8.1、@sentry/* 10.42.0、undici 7.30.1 等）。

## 校验
## 校验（已实际运行验证）

- 975 个源文件全部通过 Babel 语法解析（0 error）。
- 主进程、preload、web runtime host 三个入口均可用 esbuild 打包（0 unresolved、0 missing export）。
- **已在 `D:\TodayCN-RE\dev-runtime` 中实际启动验证**：应用正常进入 Today 主界面，账号会话恢复、Update 检查、Socket 通知、工具授权、Web runtime 均工作正常。

## 调试中发现并修复的关键问题（重建版本特有）

| 问题 | 原因 | 修复 |
|---|---|---|
| `new URL` 报 “is not a constructor” | 前缀匹配把全局 `URL` 误绑到 `NODE_DEVTOOLS_FRONTEND_URL` | 内置全局优先，不再参与别名匹配 |
| `Provide` 导出缺失 | inversify v8 把 `provide` 移到了 `@inversifyjs/binding-decorators` | 映射到新包 |
| `undici.Agent is not a constructor` | bundle 中 `undici/* .Agent */.x` 为重命名成员 | 还原注释中的原始成员名 |
| `No runtime abstraction layer installed` | 导入 `vscode-jsonrpc` 根入口（common，无 RAL） | 改为 `vscode-jsonrpc/node` |
| `Platform interface operation failed` | 同上的 RAL 问题导致 RPC 连接立即关闭 | 同上 |
| `Packaged Web runtime manifest does not declare prod` | 重建的 package.json 缺少 `todayDesktopReleaseRegion` 等元数据 | 补回 4 个 `todayDesktop*` 字段 |
| 主窗口空白 / preload 加载失败 | sandbox preload 不允许 `node:fs/promises`、`node:crypto`；解包时把跨 bundle 的同名符号导错，导致 preload 引入了不该有的模块 | 解析时按“同一 bundle 内可见”约束依赖；修正 `memory-diagnostics` 的 `memoryKiBToBytes` 归属 |
| Web runtime host 启动挂起 | 同 preload 的跨 bundle 误导入 | 同上 |

这些修复已固化在 `_tools/resolve-modules.mjs` 与 `_tools/assemble-desktop.mjs` 中，重新生成即可复现。

