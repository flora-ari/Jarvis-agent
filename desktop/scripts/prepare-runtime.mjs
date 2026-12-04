// Prepare a local, reversible runtime copy; never modify the installed source.
// Usage: node scripts/prepare-runtime.mjs [installedVersionDir] [targetDir]
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { DESKTOP_DEEP_LINK_BUILD_SCHEMES, isDesktopReleaseRegion } from '../packages/vars/src/desktop-identity.ts'

export const DESKTOP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const REQUIRED_PAYLOAD_FILES = [
  'package.json', 'icon.png', 'dist/app/main/index.js',
  'dist/preload/desktop.cjs', 'dist/app/web-runtime-host.cjs',
  'dist/pages/local-login/index.html', 'dist/pages/local-login/login.js', 'dist/pages/local-login/style.css',
  ...['desktop-update', 'capture-debug', 'debug', 'deep-link-debug', 'record-debug',
    'log-upload', 'tool-permissions', 'meeting-reminder', 'meeting-reminder-menu']
    .flatMap(page => [`dist/pages/${page}/index.html`, `dist/pages/${page}/preload.cjs`]),
  ...['child-window-loading-page', 'loading-page', 'error-page']
    .map(page => `dist/pages/${page}/index.html`),
]
export const REQUIRED_SHELL_FILES = [
  'TodayCN.runtime.exe', 'chrome_100_percent.pak', 'chrome_200_percent.pak',
  'icudtl.dat', 'resources.pak', 'v8_context_snapshot.bin', 'snapshot_blob.bin',
  'd3dcompiler_47.dll', 'dxcompiler.dll', 'dxil.dll', 'vulkan-1.dll',
  'vk_swiftshader.dll', 'vk_swiftshader_icd.json',
  'ffmpeg.dll', 'libEGL.dll', 'libGLESv2.dll',
  'locales/en-US.pak', 'resources/icon.png', 'resources/tool-manifest-identity.json',
  'resources/tools/windows/TodayWindowsPlatformHost.exe',
  'resources/tools/windows/today-windows-foreground.node',
  'resources/web-runtimes/manifest.json',
]

function contains(parent, child) {
  const relative = path.relative(parent, child)
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
}
function overlaps(a, b) { return contains(a, b) || contains(b, a) }
// Resolve existing ancestors too, so a junction cannot redirect a new target outside the project.
function canonical(file) {
  if (fs.existsSync(file)) return fs.realpathSync(file)
  const parent = path.dirname(file)
  if (parent === file) return file
  return path.join(canonical(parent), path.basename(file))
}
function requireFile(root, relative) {
  const file = path.join(root, relative)
  if (!contains(canonical(root), canonical(file)) || !fs.statSync(file).isFile()) {
    throw new Error(`Required runtime file is not a local regular file: ${file}`)
  }
}
function assertPayload(root) {
  for (const file of REQUIRED_PAYLOAD_FILES) requireFile(root, file)
  const metadata = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  if (metadata.main !== 'dist/app/main/index.js') throw new Error('Desktop package main must be dist/app/main/index.js')
  return metadata
}
function assertShell(root, environment, releaseRegion) {
  for (const file of REQUIRED_SHELL_FILES) requireFile(root, file)
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'resources/web-runtimes/manifest.json'), 'utf8'))
  const entry = manifest?.runtimes?.[environment]
  // Match DesktopWebRuntime.readManifestEntry before changing the existing payload.
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest) ||
      manifest.schemaVersion !== 2 || manifest.defaultEnvironment !== environment ||
      !entry || typeof entry !== 'object' || Array.isArray(entry) ||
      entry.environment !== environment || entry.archive !== `${environment}.asar` ||
      entry.deepLinkScheme !== DESKTOP_DEEP_LINK_BUILD_SCHEMES[releaseRegion][environment] ||
      typeof entry.buildId !== 'string' || entry.buildId.length < 16) {
    throw new Error(`Runtime manifest does not provide compatible environment ${environment}: ${root}`)
  }
  requireFile(root, `resources/web-runtimes/${entry.archive}`)
}
function assertSafeTarget(desktopRoot, target, installed) {
  const root = canonical(desktopRoot)
  const destination = canonical(target)
  const project = canonical(path.dirname(desktopRoot))
  if (!contains(project, destination) || !contains(root, destination) || contains(destination, root)) {
    throw new Error('Runtime target must be inside this project and must not overlap the desktop source root')
  }
  for (const protectedName of ['dist', 'build', 'src', 'packages', 'scripts', 'node_modules']) {
    if (overlaps(path.join(root, protectedName), destination)) throw new Error(`Runtime target overlaps protected desktop/${protectedName}`)
  }
  if (installed && overlaps(canonical(installed), destination)) throw new Error('Installed source and runtime target must not overlap')
}
function stagePayload(desktopRoot, resources) {
  const stage = path.join(resources, `.app-prepare-${randomUUID()}`)
  fs.mkdirSync(stage)
  try {
    for (const entry of ['dist', 'package.json', 'icon.png']) {
      fs.cpSync(path.join(desktopRoot, entry), path.join(stage, entry), { recursive: true, dereference: true })
    }
    assertPayload(stage)
    // A rebuilt development copy must never update itself back to the shipped app.
    const metadata = JSON.parse(fs.readFileSync(path.join(stage, 'package.json'), 'utf8'))
    metadata.todayDesktopUpdateEnabled = false
    metadata.todayDesktopLocalMode = true
    fs.writeFileSync(path.join(stage, 'package.json'), `${JSON.stringify(metadata, null, 2)}\n`)
    return stage
  } catch (error) {
    fs.rmSync(stage, { recursive: true, force: true })
    throw error
  }
}
function replacePayload(desktopRoot, runtime) {
  const resources = path.join(runtime, 'resources')
  const stage = stagePayload(desktopRoot, resources)
  const app = path.join(resources, 'app')
  const backup = fs.existsSync(app) ? path.join(resources, `app.previous-${randomUUID()}`) : undefined
  const asar = path.join(resources, 'app.asar')
  const archived = fs.existsSync(asar)
    ? (fs.existsSync(`${asar}.shipped`) ? `${asar}.shipped-${randomUUID()}` : `${asar}.shipped`)
    : undefined
  let movedApp = false
  let movedAsar = false
  try {
    if (backup) { fs.renameSync(app, backup); movedApp = true }
    if (archived) { fs.renameSync(asar, archived); movedAsar = true }
    fs.renameSync(stage, app)
    return { backup, archived }
  } catch (error) {
    const failures = [error]
    try { if (movedAsar) fs.renameSync(archived, asar) } catch (rollback) { failures.push(rollback) }
    try { if (movedApp) fs.renameSync(backup, app) } catch (rollback) { failures.push(rollback) }
    if (failures.length > 1) throw new AggregateError(failures, 'Runtime promotion and rollback failed; previous payload backups were preserved')
    throw error
  } finally {
    fs.rmSync(stage, { recursive: true, force: true })
  }
}

export function prepareRuntime({ desktopRoot = DESKTOP_ROOT, installed, target = path.join(desktopRoot, 'dev-runtime') } = {}) {
  desktopRoot = path.resolve(desktopRoot)
  target = path.resolve(target)
  installed = installed ? path.resolve(installed) : undefined
  assertSafeTarget(desktopRoot, target, installed)
  const metadata = assertPayload(desktopRoot)
  const environment = metadata.todayDesktopDefaultEnvironment ?? 'prod'
  const releaseRegion = isDesktopReleaseRegion(metadata.todayDesktopReleaseRegion) ? metadata.todayDesktopReleaseRegion : 'global'
  if (!['dev', 'staging', 'prod'].includes(environment)) throw new Error('Invalid desktop build environment')
  if (fs.existsSync(target)) {
    assertShell(target, environment, releaseRegion)
    const result = replacePayload(desktopRoot, target)
    return { target, executable: path.join(target, 'TodayCN.runtime.exe'), ...result }
  }
  if (!installed) {
    throw new Error('缺少完整本地运行时。请传入实际安装版本目录：node scripts/prepare-runtime.mjs "<installedVersionDir>"；输出默认在本项目 desktop/dev-runtime。')
  }
  assertShell(installed, environment, releaseRegion)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const stage = `${target}.prepare-${randomUUID()}`
  try {
    fs.cpSync(installed, stage, { recursive: true, dereference: true })
    assertShell(stage, environment, releaseRegion)
    const result = replacePayload(desktopRoot, stage)
    fs.renameSync(stage, target)
    const relocated = file => file && path.join(target, path.relative(stage, file))
    return { target, executable: path.join(target, 'TodayCN.runtime.exe'), backup: relocated(result.backup), archived: relocated(result.archived) }
  } finally {
    fs.rmSync(stage, { recursive: true, force: true })
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = prepareRuntime({ installed: process.argv[2], target: process.argv[3] })
    console.log('runtime ready:', result.executable)
    if (result.backup) console.log('previous app preserved:', result.backup)
    if (result.archived) console.log('original archive preserved:', result.archived)
  } catch (error) {
    console.error('Runtime preparation failed:', error.message)
    process.exitCode = 1
  }
}
