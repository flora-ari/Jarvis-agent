// Prepare a runnable dev copy of the installed runtime with our rebuilt app.
// Usage: node scripts/prepare-runtime.mjs [installedVersionDir] [targetDir]
import fs from 'node:fs'
import path from 'node:path'

const installed = process.argv[2] ?? 'D:/Today CN/versions/7b46d9b9-a395-4fcf-9109-6024a69c01c5'
const target = process.argv[3] ?? 'D:/TodayCN-RE/dev-runtime'

if (!fs.existsSync(installed)) throw new Error('installed version dir not found: ' + installed)
if (!fs.existsSync('dist/app/main/index.js')) throw new Error('run `npm run build` first')

fs.mkdirSync(target, { recursive: true })
// copy the runtime shell (exe, dlls, resources) once
if (!fs.existsSync(path.join(target, 'TodayCN.runtime.exe'))) {
  console.log('copying runtime shell...')
  fs.cpSync(installed, target, { recursive: true })
}
const resources = path.join(target, 'resources')
const asar = path.join(resources, 'app.asar')
if (fs.existsSync(asar)) fs.renameSync(asar, asar + '.shipped')
const appDir = path.join(resources, 'app')
fs.rmSync(appDir, { recursive: true, force: true })
fs.mkdirSync(appDir, { recursive: true })

// copy our app payload
for (const entry of ['dist', 'package.json', 'icon.png']) {
  const from = path.resolve(entry)
  const to = path.join(appDir, entry)
  if (fs.statSync(from).isDirectory()) fs.cpSync(from, to, { recursive: true })
  else fs.copyFileSync(from, to)
}
console.log('runtime ready:', path.join(target, 'TodayCN.runtime.exe'))
