// Static Electron/DI probe only: never invokes the application's main() or opens a web host.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
const here = path.dirname(fileURLToPath(import.meta.url))
const desktop = path.resolve(here, '../../desktop')
const require = createRequire(path.join(desktop, 'package.json'))
const { build } = require('esbuild')
const output = fs.mkdtempSync(path.join(here, 'probe-run-'))
const entry = path.join(desktop, 'src/main/index.js')
await build({
  stdin: { contents: `import ${JSON.stringify(entry.replaceAll('\\', '/'))};\nimport { DesktopMainApp } from ${JSON.stringify(path.join(desktop, 'src/app/index.ts').replaceAll('\\', '/'))};\nimport { app, ipcMain } from 'electron';\nawait DesktopMainApp.create({application:app,ipc:ipcMain,logs:{}});`, resolveDir: desktop, sourcefile: 'module-init-probe.mjs', loader: 'js' },
  bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: path.join(output, 'probe.mjs'),
  external: ['electron', 'original-fs'], loader: { '.node': 'file' },
  resolveExtensions: ['.tsx', '.ts', '.mjs', '.mts', '.jsx', '.js', '.json'],
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
  plugins: [{ name: 'suppress-normal-launch', setup(builder) {
    builder.onLoad({ filter: /[\\/]src[\\/]app[\\/]index\.ts$/ }, args => {
      const text = fs.readFileSync(args.path, 'utf8')
      if (!text.includes('        let nodeAdapter;')) throw new Error('DI probe anchor changed; probe refuses to run')
      return { contents: text.replace('        let nodeAdapter;', "        console.log('PROBE_MODULE_AND_DI_READY'); return null;\n        let nodeAdapter;"), loader: 'ts', resolveDir: path.dirname(args.path) }
    })
    builder.onLoad({ filter: /[\\/]src[\\/]main[\\/]index\.js$/ }, args => {
    const text = fs.readFileSync(args.path, 'utf8')
    if (!text.includes('\nmain();')) throw new Error('Main launch anchor changed; probe refuses to run')
    return { contents: text.replace('\nmain();', '\n// main() intentionally suppressed by probe'), loader: 'js', resolveDir: path.dirname(args.path) }
  }) } }],
})
fs.writeFileSync(path.join(output, 'wrapper.cjs'), `
const {app, session} = require('electron');
const fs = require('node:fs'), path = require('node:path');
const root = __dirname;
app.getAppPath = () => ${JSON.stringify(desktop)};
for(const name of ['appData','userData','sessionData','home','desktop','documents','downloads','temp','logs']) {
  const dir = path.join(root, name); fs.mkdirSync(dir,{recursive:true}); app.setPath(name,dir);
}
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('proxy-server','http://127.0.0.1:9');
app.commandLine.appendSwitch('proxy-bypass-list','<-loopback>');
app.setAsDefaultProtocolClient = () => { throw new Error('PROBE_BLOCKED_PROTOCOL_REGISTRATION'); };
globalThis.fetch = async () => { throw new Error('PROBE_BLOCKED_FETCH'); };
require('node:net').Socket.prototype.connect = function() { throw new Error('PROBE_BLOCKED_SOCKET'); };
for(const name of ['spawn','exec','execFile','spawnSync','execSync','execFileSync','fork']) require('node:child_process')[name] = () => { throw new Error('PROBE_BLOCKED_CHILD_PROCESS'); };
app.whenReady().then(async () => {
  session.defaultSession.webRequest.onBeforeRequest((details,done)=>done({cancel:true}));
  try { await import(require('node:url').pathToFileURL(path.join(root,'probe.mjs')).href); app.exit(0); }
  catch(error) { console.error(error.stack || error); app.exit(1); }
});
setTimeout(()=>{console.error('PROBE_TIMEOUT');app.exit(2)},20000).unref();
`)
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', ELECTRON_ENABLE_LOGGING: '1' }
delete env.ELECTRON_RUN_AS_NODE
for (const key of Object.keys(env)) if (/POSTHOG|SENTRY|TODAY_EARLY|TODAY_APP_MONITOR/.test(key)) delete env[key]
const result = spawnSync(require('electron'), [path.join(output, 'wrapper.cjs')], { cwd: desktop, env, encoding: 'utf8', timeout: 30000, windowsHide: true })
const report = `${result.stdout ?? ''}\n${result.stderr ?? ''}\nexit=${result.status}; signal=${result.signal}; error=${result.error?.message ?? ''}\n`
fs.writeFileSync(path.join(output, 'result.txt'), report)
console.log(report)
console.log('Probe artifacts:', output)
process.exitCode = result.status ?? 1
