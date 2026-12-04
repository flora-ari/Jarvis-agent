// Offline startup diagnostic: copies source only, never .env, data, or logs.
// Run from repository root: node diagnostics/backend-startup/isolated-smoke.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { fork, spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const sourceDir = path.join(repo, 'server')
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'today-backend-startup-'))
const results = { node: process.version, isolation: 'source-only temporary copy; ephemeral loopback ports; no real configuration or user data', checks: [], logs: [] }
const children = new Set()
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|SystemRoot|WINDIR|TEMP|TMP|HOME|USERPROFILE|COMSPEC)$/iu.test(k)))
let wsModule
const bootstrap = path.join(temp, 'bootstrap.mjs')
async function prepareFixture() {
  wsModule = await import(pathToFileURL(path.join(sourceDir, 'node_modules/ws/wrapper.mjs')).href)
  for (const name of ['server.mjs', 'settings-fixtures.mjs', 'real-fixtures.mjs', 'connector-vaults.mjs']) {
    fs.copyFileSync(path.join(sourceDir, name), path.join(temp, name))
  }
  fs.cpSync(path.join(sourceDir, 'node_modules/ws'), path.join(temp, 'node_modules/ws'), { recursive: true })
  fs.writeFileSync(bootstrap, `
import http from 'node:http';
const listen = http.Server.prototype.listen;
const ports = {};
let blockedFetches = 0;
globalThis.fetch = async () => { blockedFetches++; throw new Error('OUTBOUND_NETWORK_BLOCKED_BY_DIAGNOSTIC'); };
http.Server.prototype.listen = function(port, host, ...rest) {
  if (![8787,8788].includes(port) || host !== '127.0.0.1') throw new Error('unexpected listen contract');
  this.once('listening', () => {
    ports[port] = this.address().port;
    if (Object.keys(ports).length === 2) process.send({ports,blockedFetches});
  });
  return listen.call(this, Number(process.env.TEST_COLLISION_PORT || 0), host, ...rest);
};
await import('./server.mjs');
`)
}

async function launch(strict, collisionPort) {
  const child = fork(bootstrap, [], { cwd: temp, env: { ...env, REQUIRE_AUTH: String(strict), IP_ALLOWLIST: 'true', LOGIN_CODE: 'diagnostic-only-never-used', ...(collisionPort ? { TEST_COLLISION_PORT: String(collisionPort) } : {}) }, execArgv: [], silent: true })
  children.add(child)
  const output = { stdout: '', stderr: '' }
  child.stdout.on('data', b => { output.stdout += b })
  child.stderr.on('data', b => { output.stderr += b })
  child.once('exit', () => children.delete(child))
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error('startup deadline exceeded')) }, 10000)
    child.once('message', info => { clearTimeout(timer); resolve(info) })
    child.once('error', error => { clearTimeout(timer); reject(error) })
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`server exited before ready (${code}): ${output.stderr}`)) })
  })
  return { child, output, ready }
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('child cleanup deadline exceeded')), 5000)
    child.once('exit', () => { clearTimeout(timer); resolve() })
    child.kill()
  })
}
async function probe(port, target, status, expected, options = {}) {
  const response = await fetch(`http://127.0.0.1:${port}${target}`, { ...options, signal: AbortSignal.timeout(4000) })
  const body = await response.json()
  assert.equal(response.status, status, target)
  if (expected) assert.deepEqual(body, expected, target)
  results.checks.push({ name: target, port, status, body: target.includes('verify') ? { code: body.code } : body })
  return body
}
async function socketProbe(port, strict) {
  await new Promise((resolve, reject) => {
    const ws = new wsModule.WebSocket(`ws://127.0.0.1:${port}/ws`, { handshakeTimeout: 4000 })
    const timer = setTimeout(() => { ws.terminate(); reject(new Error('websocket deadline exceeded')) }, 5000)
    const fail = error => { clearTimeout(timer); ws.terminate(); reject(error) }
    ws.on('error', fail)
    ws.on('unexpected-response', (_req, response) => {
      clearTimeout(timer)
      response.resume()
      ws.removeListener('error', fail)
      ws.on('error', () => {})
      ws.terminate()
      try { assert.equal(strict, true); assert.equal(response.statusCode, 401); results.checks.push({ name: 'strict websocket rejects missing ticket', status: 401 }); resolve() } catch (error) { reject(error) }
    })
    ws.on('open', () => {
      if (strict) return fail(new Error('strict websocket unexpectedly accepted'))
      ws.send(JSON.stringify({ type: 'device.hello' }))
    })
    const messages = []
    ws.on('message', data => {
      try {
        const body = JSON.parse(String(data))
        messages.push(body)
        if (messages.length === 1) {
          assert.equal(body.type, 'cloud.hello_ack')
          assert.equal(body.messageProtocolVersion, 'canonical-v1')
          ws.send(JSON.stringify({ type: 'device.heartbeat' }))
        } else {
          assert.equal(body.type, 'cloud.heartbeat_ack')
          clearTimeout(timer)
          ws.close()
          results.checks.push({ name: 'default websocket hello and heartbeat', messages })
          resolve()
        }
      } catch (error) { fail(error) }
    })
  })
}

let holder
try {
  await prepareFixture()
  for (const strict of [false, true]) {
    const server = await launch(strict)
    try {
      const info = await server.ready
      assert.equal(info.blockedFetches, 0)
      const api = info.ports['8787'], auth = info.ports['8788']
      await probe(api, '/health', 200, { ok: true })
      await probe(auth, '/api/auth/ok', 200, { ok: true })
      await probe(auth, '/health', 404, { error: 'not_found', path: '/health' })
      await probe(auth, '/api/auth/phone-number/verify', 400, null, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ account: 'not-a-user', password: 'not-a-password' }) })
      const guarded = await probe(auth, '/api/auth/get-session', 401, { error: 'unauthorized', message: 'Login required' })
      assert.equal(guarded.error, 'unauthorized')
      if (strict) await probe(api, '/ws-ticket', 401, { success: false, code: 'auth.unauthenticated', message: 'Unauthorized' })
      await socketProbe(api, strict)
      assert.equal(fs.existsSync(path.join(temp, 'data/sessions.json')), false, 'must not issue any session')
      results.logs.push({ mode: strict ? 'strict' : 'default', ...server.output, note: 'banner ports are hardcoded source defaults; actual probe ports are ephemeral' })
    } finally { await stop(server.child) }
  }

  const bom = path.join(temp, 'synthetic-bom.env')
  fs.writeFileSync(bom, '﻿DIAGNOSTIC_KEY=synthetic-not-a-secret\n')
  const child = spawnSync(process.execPath, [`--env-file=${bom}`, '-e', 'console.log(JSON.stringify({standardKeyPresent:Object.hasOwn(process.env,"DIAGNOSTIC_KEY"),bomKeyPresent:Object.hasOwn(process.env,"\\uFEFFDIAGNOSTIC_KEY")}))'], { cwd: temp, env, encoding: 'utf8', timeout: 5000 })
  assert.equal(child.status, 0, child.stderr)
  const parsed = JSON.parse(child.stdout)
  results.checks.push({ name: 'Node CLI UTF-8 BOM env parsing (synthetic)', ...parsed })
  assert.deepEqual(parsed, { standardKeyPresent: false, bomKeyPresent: true })

  holder = net.createServer()
  await new Promise((resolve, reject) => { holder.once('error', reject); holder.listen(0, '127.0.0.1', resolve) })
  const collision = await launch(false, holder.address().port)
  let collisionError
  try { await collision.ready } catch (error) { collisionError = error }
  assert.ok(collisionError)
  assert.match(collision.output.stderr, /EADDRINUSE/)
  results.checks.push({ name: 'occupied ephemeral port fails explicitly', code: 'EADDRINUSE' })
  results.logs.push({ mode: 'port-collision', ...collision.output })
  results.passed = true
} catch (error) {
  results.passed = false
  results.error = error.stack
  process.exitCode = 1
} finally {
  for (const child of children) await stop(child)
  if (holder) await new Promise(resolve => holder.close(resolve))
  fs.rmSync(temp, { recursive: true, force: true })
}
// Only synthetic configuration and temporary-state results are included.
console.log(JSON.stringify(results, null, 2))
