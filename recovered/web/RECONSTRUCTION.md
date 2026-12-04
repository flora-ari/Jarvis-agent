# Web 端恢复说明（apps/web）

## 来源
- 安装包内 `resources/web-runtimes/prod.asar`（126 MB）
- 构建信息 `public/build-info.json`：
  - commit `63bdcb3901cf54f83828b8459e0d03cf70d3fed3`（branch: dev，dirty: false）
  - 构建时间 2026-11-27T11:06:22Z，环境 production，区域 cn
  - 原始 CI 构建路径（来自 `required-server-files.json`）：`D:\a\today-platform-web\today-platform-web\apps\web`
- 技术栈：Next.js（Turbopack 生产构建）+ pnpm workspace monorepo，包名 `@todayai-labs/web`

## 已恢复
| 内容 | 位置 | 说明 |
|---|---|---|
| 路由清单 129 条（页面 + API） | `apps/web/routes.json` | 含原始 app 路由分组（(app)/(auth)/(main-app)/(opal) 等） |
| 源码目录骨架 | `apps/web/src/app/**` | 按 129 条路由 1:1 生成的 `page.tsx` / `route.ts` 占位，文件头记录了原始路径与对应构建产物 |
| Next.js 构建配置 | `apps/web/next.config.recovered.json` | env、compiler.define（区域 cn、功能开关）、images、pageExtensions（含 `desktop.tsx`）等 |
| 应用依赖清单 | `apps/web/package.json` | 123 个依赖 + 39 个开发依赖；`catalog:` 为 pnpm catalog 版本，需用原仓库 catalog 或按需补版本 |
| workspace 包引用 | `apps/web/workspace-dependencies.json` | 23 个 `@todayai-labs/*` 内部包 |
| 静态资源 | `apps/web/public/` | 原样提取（21 MB，含图片、字体、下载页资源、sw.js、build-info.json） |
| standalone 服务入口 | `apps/web/server.js` | 原样提取 |
| 服务端构建产物 | `apps/web/.recovered/server/` | 已用 oxfmt 反压缩格式化（保留 minify 后的变量名） |
| 客户端构建产物 | `apps/web/.recovered/static/` | 同上；chunk 名为内容哈希，**无法**还原原始文件名 |
| Next manifests | `apps/web/.next-manifests/` | 路由/构建/预渲染 manifests，可用于核对 |
| 组件运行时测试夹具 | `packages/today-widget-runtime/` | 原样提取（含 tckb 样例与 README） |

## 无法直接恢复
1. **原始 TS/TSX 源码**：生产构建为 minify 输出，且 `public` 未包含 source map（.map 均为 53 字节占位）。
2. **客户端组件树与样式源码**：chunk 名为内容哈希（如 `0-4v5oewnw044.js`），无路径信息；只能通过反压缩后的代码人工重写。
3. **服务端业务逻辑**：可读性仅为“反压缩”，变量名仍为单字母；但 route 分组、schema（zod）、错误码、API 路径等字符串均保留，可作为重写依据。
4. **pnpm catalog 的具体版本号**：`package.json` 中为 `catalog:` 占位，需原 `pnpm-workspace.yaml`（未包含在安装包中）。

## 建议的恢复流程
1. 以 `apps/web/src/app/**` 骨架为目录基线，把 `routes.json` 当作路由验收清单。
2. 从 `.recovered/server/chunks/` 中按文件名（部分 chunk 名保留了 `packages_api-client_src_generated_zod_gen_ts` 这类原始路径片段）定位共享逻辑。
3. 桌面端继续加载原有 `prod.asar` 不受影响；Web 端重写可逐步替换。
4. 优先重写：`src/lib/**`、`packages/api-client/**`（zod schema 生成物在 `.recovered/server/chunks/packages_api-client_src_generated_zod_gen_ts_*.js` 中有完整 schema 定义）、`packages/today-widget-runtime/**`。

## 重要提示
- 本目录只是“可用的重建起点”，不是原始仓库的等价物。
- 生产密钥在 `next.config.recovered.json` 的 `env` 中可见（PostHog token 等）；如仓库将公开，请先轮换。
