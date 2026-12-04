// Build the desktop app with esbuild.
// Outputs match the paths the runtime expects:
//   dist/app/main/index.js      (ESM main process)
//   dist/preload/desktop.cjs    (CJS preload)
//   dist/app/web-runtime-host.cjs (CJS web runtime host)
import { build } from 'esbuild'
import fs from 'node:fs'

const common = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  sourcemap: false,
  logLevel: 'info',
  external: ['electron', 'original-fs'],
  resolveExtensions: ['.tsx', '.ts', '.mjs', '.mts', '.jsx', '.js', '.json'],
  loader: { '.node': 'file' },
}

fs.mkdirSync('dist/app/main', { recursive: true })
fs.mkdirSync('dist/preload', { recursive: true })

await build({ ...common, entryPoints: ['src/main/index.js'], outfile: 'dist/app/main/index.js', format: 'esm', banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" } })
await build({ ...common, entryPoints: ['src/preload/desktop.ts'], outfile: 'dist/preload/desktop.cjs', format: 'cjs' })
await build({ ...common, entryPoints: ['src/app/modules/web-runtime/runtime-host.ts'], outfile: 'dist/app/web-runtime-host.cjs', format: 'cjs' })

// Only the local credential page is authored here; keep all recovered renderer assets.
fs.cpSync('src/pages/local-login', 'dist/pages/local-login', { recursive: true })
// renderer pages are prebuilt assets already present under dist/pages
console.log('build complete')
