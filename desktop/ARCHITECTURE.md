# Desktop Architecture

- `src/main`：Electron 主进程、窗口、认证、更新、Socket、工具授权
- `src/preload`：`WebExtendedAPI` 桥接
- `src/app/modules`：桌面能力模块
- `packages/`：API client、平台接口、Socket、Node 适配器等共享包
- `build.mjs`：esbuild 构建入口
- `scripts/prepare-runtime.mjs`：生成可运行开发副本

构建：

```bash
npm install
npm run build
node scripts/prepare-runtime.mjs
```
