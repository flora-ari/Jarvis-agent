// Reusable real-backend fixture for tests and GUI integration, never real env/data.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const source = path.join(repo, 'server')
const systemEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SystemRoot|WINDIR|TEMP|TMP|HOME|USERPROFILE|COMSPEC)$/iu.test(key)))
const bootstrapSource = `
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if (process.env.DIAGNOSTIC_FAIL_PROOF_WRITES === 'true') {
  const write = fs.writeFileSync;
  fs.writeFileSync = function(file, data, options) {
    if (typeof file === 'string' && path.dirname(path.resolve(file)) === path.resolve('data') && path.basename(file).startsWith('session-auth-generations.json')) {
      const fd = fs.openSync(file, options?.flag ?? 'w', 0o600);
      fs.closeSync(fd);
      const error = new Error('Synthetic proof storage failure');
      error.code = 'ENOSPC';
      throw error;
    }
    return write.call(this, file, data, options);
  };
}
let blockedFetches = 0;
globalThis.fetch = async () => { blockedFetches++; throw new Error('OUTBOUND_NETWORK_BLOCKED_BY_AUTH_TEST'); };
const createServer = http.createServer;
const auth = createServer(), api = createServer();
await Promise.all([auth, api].map(server => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
})));
const ports = { 8788:auth.address().port, 8787:api.address().port };
// Bind before importing source: PUBLIC_BASE_URL is captured during module init.
// Keep both sockets open, avoiding a release/rebind ephemeral-port race.
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1:' + ports[8787];
const servers = [auth, api];
let created = 0;
http.createServer = (...args) => {
  if (created >= servers.length || args.length !== 1 || typeof args[0] !== 'function') throw new Error('Unexpected server construction');
  const server = servers[created++];
  server.on('request', args[0]);
  return server;
};
for (const [server, expectedPort] of [[auth,8788],[api,8787]]) server.listen = function(port, host, callback) {
  if(port !== expectedPort || host !== '127.0.0.1' || typeof callback !== 'function') throw new Error('Unexpected listener');
  queueMicrotask(() => callback.call(this));
  return this;
};
process.on('message', m => { if(m === 'network-count') process.send({ type:'network-count', blockedFetches }); });
try {
  await import('./server.mjs');
  if(created !== servers.length) throw new Error('Incomplete backend listener initialization');
} finally {
  http.createServer = createServer;
  delete auth.listen;
  delete api.listen;
}
process.send({ type:'ready', ports });
`
function waitForExit(exited, milliseconds) {
  let timer
  return Promise.race([exited, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('fixture cleanup deadline exceeded')), milliseconds) })]).finally(() => clearTimeout(timer))
}
/** Synthetic state only; requireAuth:null omits the flag to observe server defaults. Await stop() in finally. */
export async function startIsolatedBackend({ username, password, requireAuth = true, loginCode, cookieSecure = false, initialSessions = [], initialSessionProofs = [], jwtSecret, failProofWrites = false } = {}) {
  for (const value of [username, password, loginCode, jwtSecret]) if (value !== undefined && typeof value !== 'string') throw new TypeError('Synthetic credentials must be strings')
  if (jwtSecret !== undefined && !jwtSecret) throw new TypeError('Synthetic JWT secret must not be empty')
  if ((requireAuth !== null && typeof requireAuth !== 'boolean') || typeof cookieSecure !== 'boolean' || typeof failProofWrites !== 'boolean') throw new TypeError('Fixture flags must be booleans; null requireAuth observes the server default')
  if (!Array.isArray(initialSessions) || initialSessions.some(row => !Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' || !Number.isFinite(row[1]))) throw new TypeError('Synthetic sessions must be [string, expiryMilliseconds] tuples')
  if (!Array.isArray(initialSessionProofs) || initialSessionProofs.some(row => !Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' || typeof row[1] !== 'string' || !/^[0-9a-f]{64}$/u.test(row[1]))) throw new TypeError('Synthetic session proofs must be [string, hmacGeneration] tuples')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'today-auth-contract-'))
  let child, exited, stopPromise, stderr = ''
  const stop = () => {
    if (!stopPromise) stopPromise = (async () => {
      if (child?.pid && child.exitCode === null && child.signalCode === null) {
        child.kill()
        try { await waitForExit(exited, 5000) }
        catch { child.kill('SIGKILL'); await waitForExit(exited, 3000) }
      } else if (exited) await exited
      fs.rmSync(dir, { recursive: true, force: true })
    })()
    return stopPromise
  }
  try {
    for (const name of ['server.mjs', 'settings-fixtures.mjs', 'real-fixtures.mjs', 'connector-vaults.mjs']) fs.copyFileSync(path.join(source, name), path.join(dir, name))
    fs.cpSync(path.join(source, 'node_modules/ws'), path.join(dir, 'node_modules/ws'), { recursive: true })
    fs.mkdirSync(path.join(dir, 'contracts'))
    fs.copyFileSync(path.join(repo, 'contracts/local-auth.schema.json'), path.join(dir, 'contracts/local-auth.schema.json'))
    const operation = JSON.parse(fs.readFileSync(path.join(dir, 'contracts/local-auth.schema.json'), 'utf8'))['x-operation']
    fs.mkdirSync(path.join(dir, 'data'))
    if (initialSessions.length) fs.writeFileSync(path.join(dir, 'data/sessions.json'), JSON.stringify(initialSessions))
    if (initialSessionProofs.length) fs.writeFileSync(path.join(dir, 'data/session-auth-generations.json'), JSON.stringify(initialSessionProofs))
    fs.writeFileSync(path.join(dir, 'bootstrap.mjs'), bootstrapSource)
    const env = { ...systemEnv, IP_ALLOWLIST: 'true', COOKIE_SECURE: String(cookieSecure), LOCAL_JWT_SECRET: jwtSecret ?? crypto.randomBytes(32).toString('hex') }
    if (requireAuth !== null) env.REQUIRE_AUTH = String(requireAuth)
    if (username !== undefined) env.LOCAL_ACCOUNT = username
    if (password !== undefined) env.LOCAL_PASSWORD = password
    if (loginCode !== undefined) env.LOGIN_CODE = loginCode
    if (failProofWrites) env.DIAGNOSTIC_FAIL_PROOF_WRITES = 'true'
    child = fork(path.join(dir, 'bootstrap.mjs'), [], { cwd: dir, execArgv: [], silent: true, env })
    exited = new Promise(resolve => child.once('close', resolve))
    child.stdout.resume()
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-32768) })
    const { ports } = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { cleanup(); reject(new Error('fixture startup deadline exceeded')) }, 10000)
      const onMessage = info => { if (info?.type === 'ready') { cleanup(); resolve(info) } }
      const onError = error => { cleanup(); reject(error) }
      const onExit = code => { cleanup(); reject(new Error(`fixture exited before ready (${code}): ${stderr}`)) }
      function cleanup() { clearTimeout(timer); child.off('message', onMessage); child.off('error', onError); child.off('exit', onExit) }
      child.on('message', onMessage)
      child.once('error', onError)
      child.once('exit', onExit)
    })
    const apiOrigin = `http://127.0.0.1:${ports['8787']}`
    const authOrigin = `http://127.0.0.1:${ports['8788']}`
    return {
      apiOrigin, authOrigin, wsUrl: apiOrigin.replace(/^http/u, 'ws') + '/ws', stop,
      // Helpers below operate only on this fixture's temporary state.
      dir,
      get stderr() { return stderr },
      sessions() { try { return JSON.parse(fs.readFileSync(path.join(dir, 'data/sessions.json'), 'utf8')) } catch (e) { if (e.code === 'ENOENT') return []; throw e } },
      sessionProofs() { try { return JSON.parse(fs.readFileSync(path.join(dir, 'data/session-auth-generations.json'), 'utf8')) } catch (e) { if (e.code === 'ENOENT') return []; throw e } },
      requestRecords() {
        let text
        try { text = fs.readFileSync(path.join(dir, 'requests.log'), 'utf8') }
        catch (error) { if (error.code === 'ENOENT') return []; throw error }
        const records = []
        for (const line of text.split(/\r?\n/u)) {
          let row
          try { row = JSON.parse(line) } catch { continue } // Empty/incomplete last line is not a finished request.
          if (!row || (row.host !== 'api' && row.host !== 'auth') ||
            typeof row.method !== 'string' || !/^[A-Z]+$/u.test(row.method) ||
            typeof row.url !== 'string' || !Number.isInteger(row.status) || row.status < 100 || row.status > 599) continue
          let pathname
          try { pathname = new URL(row.url, 'http://fixture.invalid').pathname } catch { continue }
          records.push({ kind: row.host, method: row.method, path: pathname, status: row.status })
        }
        return records
      },
      async request(target, options = {}, api = false) {
        if (typeof target !== 'string' || !target.startsWith('/') || target.startsWith('//')) throw new TypeError('Fixture request requires a local relative path')
        const response = await fetch((api ? apiOrigin : authOrigin) + target, { ...options, signal: AbortSignal.timeout(4000), redirect: 'error' })
        const text = await response.text()
        return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null }
      },
      login(body, options = {}) { return this.request(operation.path, { method: operation.method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...options }) },
      async assertNoExternalRequests() {
        const result = await new Promise((resolve, reject) => {
          const timer = setTimeout(() => { cleanup(); reject(new Error('network inspection deadline exceeded')) }, 3000)
          const onMessage = info => { if (info?.type === 'network-count') { cleanup(); resolve(info) } }
          const onError = error => { cleanup(); reject(error) }
          const onExit = () => { cleanup(); reject(new Error('fixture exited during network inspection')) }
          function cleanup() { clearTimeout(timer); child.off('message', onMessage); child.off('error', onError); child.off('exit', onExit) }
          child.on('message', onMessage)
          child.once('error', onError)
          child.once('exit', onExit)
          child.send('network-count', error => { if (error) onError(error) })
        })
        assert.equal(result.blockedFetches, 0, 'fixture attempted external services')
      },
    }
  } catch (error) { await stop(); throw error }
}
