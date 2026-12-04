import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { prepareRuntime, REQUIRED_PAYLOAD_FILES, REQUIRED_SHELL_FILES, DESKTOP_ROOT } from '../../desktop/scripts/prepare-runtime.mjs'

const directory = path.dirname(fileURLToPath(import.meta.url))
function put(root, file, contents = 'fixture') {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), contents)
}
function fixture(t) {
  const root = fs.mkdtempSync(path.join(directory, 'fixture-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const desktopRoot = path.join(root, 'desktop')
  const target = path.join(desktopRoot, 'dev-runtime')
  for (const file of REQUIRED_PAYLOAD_FILES) put(desktopRoot, file)
  put(desktopRoot, 'package.json', JSON.stringify({ main: 'dist/app/main/index.js', todayDesktopDefaultEnvironment: 'prod', todayDesktopReleaseRegion: 'cn', todayDesktopUpdateEnabled: true }))
  put(desktopRoot, 'build/keep.txt', 'user build')
  put(desktopRoot, 'package-lock.json', 'user lock')
  function shell(at = target) {
    for (const file of REQUIRED_SHELL_FILES) put(at, file)
    put(at, 'resources/web-runtimes/manifest.json', JSON.stringify({ schemaVersion: 2, defaultEnvironment: 'prod', runtimes: { prod: { archive: 'prod.asar', environment: 'prod', buildId: 'fixture-build-identity', deepLinkScheme: 'today-cn' } } }))
    put(at, 'resources/web-runtimes/prod.asar')
    put(at, 'resources/app/old.txt', 'old payload')
    put(at, 'resources/app.asar', 'original archive')
    return at
  }
  return { root, desktopRoot, target, shell }
}

test('default target belongs to desktop root regardless of cwd; keeps shell and user files', t => {
  const f = fixture(t)
  f.shell()
  const result = prepareRuntime({ desktopRoot: f.desktopRoot })
  assert.equal(result.target, f.target)
  assert.equal(fs.readFileSync(path.join(result.backup, 'old.txt'), 'utf8'), 'old payload')
  assert.equal(fs.existsSync(path.join(f.target, 'resources/app/dist/app/main/index.js')), true)
  assert.equal(fs.readFileSync(path.join(f.desktopRoot, 'build/keep.txt'), 'utf8'), 'user build')
  assert.equal(fs.readFileSync(path.join(f.desktopRoot, 'package-lock.json'), 'utf8'), 'user lock')
  assert.equal(fs.readFileSync(path.join(f.target, 'resources/app.asar.shipped'), 'utf8'), 'original archive')
  assert.equal(fs.existsSync(path.join(f.target, 'resources/web-runtimes/prod.asar')), true)
})

test('CLI invoked from another cwd uses its own desktop root', t => {
  const f = fixture(t)
  f.shell()
  const script = 'scripts/prepare-runtime.mjs'
  const identity = 'packages/vars/src/desktop-identity.ts'
  put(f.desktopRoot, script, fs.readFileSync(path.join(DESKTOP_ROOT, script)))
  put(f.desktopRoot, identity, fs.readFileSync(path.join(DESKTOP_ROOT, identity)))
  const result = spawnSync(process.execPath, [path.join(f.desktopRoot, script)], { cwd: f.root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.ok(result.stdout.includes(path.join(f.target, 'TodayCN.runtime.exe')))
  assert.equal(fs.existsSync(path.join(f.root, 'dev-runtime')), false)
  const copied = JSON.parse(fs.readFileSync(path.join(f.target, 'resources/app/package.json'), 'utf8'))
  const original = JSON.parse(fs.readFileSync(path.join(f.desktopRoot, 'package.json'), 'utf8'))
  assert.equal(copied.todayDesktopUpdateEnabled, false)
  assert.equal(copied.todayDesktopLocalMode, true)
  assert.equal(original.todayDesktopLocalMode, undefined)
  assert.equal(original.todayDesktopUpdateEnabled, true)
})

test('incomplete payload does not touch previous app or original archive', t => {
  const f = fixture(t)
  f.shell()
  fs.unlinkSync(path.join(f.desktopRoot, 'dist/preload/desktop.cjs'))
  assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot }), /desktop.cjs/)
  assert.equal(fs.readFileSync(path.join(f.target, 'resources/app/old.txt'), 'utf8'), 'old payload')
  assert.equal(fs.readFileSync(path.join(f.target, 'resources/app.asar'), 'utf8'), 'original archive')
})

test('an exe alone is not a complete runtime', t => {
  const f = fixture(t)
  put(f.target, 'TodayCN.runtime.exe')
  assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot }), /runtime|运行时/i)
  assert.equal(fs.existsSync(path.join(f.target, 'resources/app')), false)
})

test('missing runtime requires explicit source without assuming installation UUID', t => {
  const f = fixture(t)
  assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot }), /installedVersionDir|安装版本目录/)
  assert.equal(fs.existsSync(f.target), false)
})

test('copies a complete explicit source to a new local target without changing source', t => {
  const f = fixture(t)
  const installed = f.shell(path.join(f.root, 'installed'))
  const result = prepareRuntime({ desktopRoot: f.desktopRoot, installed })
  assert.equal(result.target, f.target)
  assert.equal(fs.readFileSync(path.join(installed, 'resources/app.asar'), 'utf8'), 'original archive')
  assert.equal(fs.readFileSync(path.join(installed, 'resources/app/old.txt'), 'utf8'), 'old payload')
  assert.equal(fs.existsSync(path.join(f.target, 'resources/app/dist/app/main/index.js')), true)
})

test('rejects targets outside project or overlapping source/payload before writes', t => {
  const f = fixture(t)
  const installed = f.shell(path.join(f.root, 'installed'))
  for (const target of [f.desktopRoot, path.join(f.desktopRoot, 'build'), path.join(f.desktopRoot, 'dist'), installed, path.join(installed, 'nested'), path.dirname(f.root)]) {
    assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot, installed, target }), /overlap|project|项目|重叠|protected/i)
  }
  assert.equal(fs.readFileSync(path.join(installed, 'resources/app.asar'), 'utf8'), 'original archive')
})

test('a junction cannot redirect a new target outside desktop', t => {
  const f = fixture(t)
  const outside = path.join(f.root, 'outside')
  fs.mkdirSync(outside)
  fs.symlinkSync(outside, path.join(f.desktopRoot, 'redirect'), 'junction')
  assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot, target: path.join(f.desktopRoot, 'redirect/new-runtime') }), /overlap|project/i)
  assert.deepEqual(fs.readdirSync(outside), [])
})

test('incompatible manifest is rejected before replacing app', t => {
  const f = fixture(t)
  f.shell()
  const manifestPath = path.join(f.target, 'resources/web-runtimes/manifest.json')
  const valid = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const invalid = [
    { ...valid, defaultEnvironment: 'staging' },
    { ...valid, runtimes: { prod: { ...valid.runtimes.prod, buildId: 'short' } } },
    { ...valid, runtimes: { prod: { ...valid.runtimes.prod, buildId: 12345678901234567 } } },
    { ...valid, runtimes: { prod: { ...valid.runtimes.prod, deepLinkScheme: 'today' } } },
    { ...valid, runtimes: { prod: [] } },
    null,
  ]
  for (const manifest of invalid) {
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot }), /manifest/i)
    assert.equal(fs.readFileSync(path.join(f.target, 'resources/app/old.txt'), 'utf8'), 'old payload')
    assert.equal(fs.readFileSync(path.join(f.target, 'resources/app.asar'), 'utf8'), 'original archive')
  }
})

test('missing web archive is rejected without replacing app', t => {
  const f = fixture(t)
  f.shell()
  fs.unlinkSync(path.join(f.target, 'resources/web-runtimes/prod.asar'))
  assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot }), /prod.asar/)
  assert.equal(fs.readFileSync(path.join(f.target, 'resources/app/old.txt'), 'utf8'), 'old payload')
})

test('promotion failure restores original app and archive', t => {
  const f = fixture(t)
  f.shell()
  const rename = fs.renameSync
  fs.renameSync = (from, to) => {
    if (path.basename(from).startsWith('.app-prepare-') && path.basename(to) === 'app') throw new Error('simulated promotion failure')
    return rename(from, to)
  }
  try {
    assert.throws(() => prepareRuntime({ desktopRoot: f.desktopRoot }), /simulated promotion failure/)
  } finally {
    fs.renameSync = rename
  }
  assert.equal(fs.readFileSync(path.join(f.target, 'resources/app/old.txt'), 'utf8'), 'old payload')
  assert.equal(fs.readFileSync(path.join(f.target, 'resources/app.asar'), 'utf8'), 'original archive')
})

test('preparation keeps previous backups on repeated runs', t => {
  const f = fixture(t)
  f.shell()
  const first = prepareRuntime({ desktopRoot: f.desktopRoot })
  const second = prepareRuntime({ desktopRoot: f.desktopRoot })
  assert.notEqual(first.backup, second.backup)
  assert.equal(fs.existsSync(path.join(first.backup, 'old.txt')), true)
  assert.equal(fs.existsSync(path.join(second.backup, 'package.json')), true)
})
