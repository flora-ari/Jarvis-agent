#!/usr/bin/env node
// Local OpenClaw WeChat (ClawBot) sidecar.
// Polls the Today backend for connect/disconnect commands, starts the WeChat QR login,
// uploads the QR as a data URL, and reports connection status.
import { spawn, execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createWriteStream } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import qrcode from 'qrcode'

const BACKEND = (process.env.TODAY_BACKEND ?? 'https://ai.xiaodaiyang.top').replace(/\/$/, '')
const SECRET = process.env.OPENCLAW_BRIDGE_SECRET ?? ''
const OPENCLAW = process.env.OPENCLAW_BIN ?? 'D:/nodejs/openclaw.cmd'
const OPENCLAW_JS = process.env.OPENCLAW_JS ?? 'D:/nodejs/node_modules/openclaw/openclaw.mjs'
const GATEWAY_PORT = Number(process.env.OPENCLAW_GATEWAY_PORT ?? 18789)
const LOG_PATH = process.env.OPENCLAW_SIDECAR_LOG ?? 'D:\TodayCN-RE\wechat-bridge\openclaw-sidecar.log'

if (!SECRET) {
  console.error('OPENCLAW_BRIDGE_SECRET is required')
  process.exit(2)
}

const logStream = createWriteStream(LOG_PATH, { flags: 'a' })
const log = (...args) => {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}`
  console.log(line)
  logStream.write(line + '\n')
}

const headers = { 'content-type': 'application/json', 'x-openclaw-secret': SECRET }
let gatewayStarting = false
let loginChild = null
let loginBuffer = ''
let lastQr = ''
let lastQrAt = 0
let statusPending = false
let lastStatus = null
let lastStatusAt = 0
let lastReportedAt = 0
let pendingConnect = false
let wantLogin = false
let channelStarted = false

async function backend(path, options = {}) {
  const res = await fetch(`${BACKEND}${path}`, { ...options, headers: { ...headers, ...(options.headers ?? {}) } })
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!res.ok) throw new Error(`${path} ${res.status} ${String(text).slice(0, 200)}`)
  return data
}

function runOpenclaw(args, timeout = 30000) {
  return new Promise((resolve) => {
    execFile(process.execPath, [OPENCLAW_JS, ...args], { timeout, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({ code: error?.code ?? 0, stdout: String(stdout ?? ''), stderr: String(stderr ?? ''), error })
    })
  })
}

async function gatewayReady() {
  try {
    const res = await fetch(`http://127.0.0.1:${GATEWAY_PORT}/`, { signal: AbortSignal.timeout(1200) })
    return res.status < 500
  } catch {
    return false
  }
}

async function ensureGateway() {
  if (await gatewayReady()) return true
  if (gatewayStarting) {
    for (let i = 0; i < 50 && gatewayStarting; i += 1) await delay(1000)
    return await gatewayReady()
  }
  gatewayStarting = true
  log('starting OpenClaw gateway')
  const child = spawn(process.execPath, [OPENCLAW_JS, 'gateway'], { windowsHide: true, detached: true, stdio: 'ignore' })
  child.unref()
  for (let i = 0; i < 45; i += 1) {
    await delay(2000)
    if (await gatewayReady()) {
      gatewayStarting = false
      log('OpenClaw gateway ready')
      return true
    }
  }
  gatewayStarting = false
  log('OpenClaw gateway did not become ready')
  return false
}

async function getWeixinStatus() {
  try {
    const dir = path.join(process.env.USERPROFILE ?? 'C:\Users\Administrator', '.openclaw', 'openclaw-weixin', 'accounts')
    const files = fs.readdirSync(dir).filter((name) => name.endsWith('.json') && !name.endsWith('.sync.json') && !name.endsWith('.context-tokens.json'))
    const account = files[0] ? files[0].replace(/\.json$/u, '') : ''
    lastStatus = { connected: files.length > 0, running: channelStarted, account }
    lastStatusAt = Date.now()
    return lastStatus
  } catch {
    lastStatus = { connected: false, running: channelStarted, account: '' }
    lastStatusAt = Date.now()
    return lastStatus
  }
}

async function reportStatus(force = false) {
  const status = await getWeixinStatus()
  if (!status) return
  if (!force && Date.now() - lastReportedAt < 10000) return
  lastReportedAt = Date.now()
  try {
    await backend('/bridge/openclaw/status', { method: 'POST', body: JSON.stringify(status) })
  } catch (error) {
    log('report status failed', String(error?.message ?? error))
  }
}

function stopLogin() {
  if (loginChild) {
    try { loginChild.kill() } catch {}
    loginChild = null
  }
  loginBuffer = ''
}

async function startLogin() {
  if (loginChild) {
    if (Date.now() - lastQrAt < 25000) return
    log('QR stale, restarting login')
    stopLogin()
  }
  if (!(await ensureGateway())) {
    log('gateway unavailable, queueing connect')
    pendingConnect = true
    return
  }
  pendingConnect = false
  log('starting WeChat QR login')
  loginBuffer = ''
  loginChild = spawn(process.execPath, [OPENCLAW_JS, 'channels', 'login', '--channel', 'openclaw-weixin', '--verbose'], {
    windowsHide: true,
    env: { ...process.env },
  })
  const handle = async (chunk) => {
    loginBuffer += chunk.toString('utf8')
    const matches = [...loginBuffer.matchAll(/https:\/\/liteapp\.weixin\.qq\.com\/q\/[^\s]+/gu)]
    const url = matches.at(-1)?.[0]?.replace(/\x1b\[[0-9;]*m/gu, '')
    if (url && url !== lastQr) {
      lastQr = url
      lastQrAt = Date.now()
      try {
        const dataUrl = await qrcode.toDataURL(url, { margin: 1, width: 360 })
        await backend('/bridge/openclaw/qr', { method: 'POST', body: JSON.stringify({ qrDataUrl: dataUrl, sessionId: Date.now().toString(36) }) })
        log('QR uploaded', url.slice(0, 80))
      } catch (error) {
        log('QR upload failed', String(error?.message ?? error))
      }
    }
  }
  loginChild.stdout?.on('data', (chunk) => void handle(chunk))
  loginChild.stderr?.on('data', (chunk) => void handle(chunk))
  loginChild.on('exit', (code) => {
    log('login process exit', String(code), 'tail=' + loginBuffer.replace(/\[[0-9;]*m/gu, '').slice(-300).replace(/\s+/gu, ' '))
    loginChild = null
    lastQr = ''
    lastQrAt = 0
    if (wantLogin) setTimeout(() => { void startLogin() }, 1500)
  })
}

async function startChannel() {
  return await new Promise((resolve) => {
    execFile(process.execPath, [OPENCLAW_JS, 'gateway', 'call', 'channels.start', '--params', JSON.stringify({ channel: 'openclaw-weixin' }), '--json'], { timeout: 30000, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      log('start channel', error ? String(error.code) : 'ok', String(stdout ?? '').slice(0, 120), String(stderr ?? '').slice(0, 120))
      resolve(!error)
    })
  })
}

async function logout() {
  stopLogin()
  log('logging out WeChat bot')
  const result = await runOpenclaw(['channels', 'logout', '--channel', 'openclaw-weixin'], 30000)
  log('logout exit', String(result.code), result.stderr.slice(0, 200))
  lastStatus = { connected: false, account: '' }
  try { await backend('/bridge/openclaw/status', { method: 'POST', body: JSON.stringify(lastStatus) }) } catch {}
}

async function loop() {
  log('sidecar started', BACKEND)
  void (async () => {
    if (!(await ensureGateway())) return
    const status = await getWeixinStatus()
    if (!status?.connected) {
      wantLogin = true
      await startLogin()
    }
  })()
  while (true) {
    try {
      const result = await backend('/bridge/openclaw/poll')
      const command = result?.command
      if (command?.action === 'connect') {
        wantLogin = true
        await startLogin()
      } else if (pendingConnect && (await gatewayReady())) {
        await startLogin()
      } else if (command?.action === 'disconnect') {
        wantLogin = false
        await logout()
      }
      await reportStatus()
      const status = await getWeixinStatus()
      if (status?.connected) {
        wantLogin = false
        stopLogin()
        if (!channelStarted) {
          channelStarted = await startChannel()
        }
      }
    } catch (error) {
      log('poll failed', String(error?.message ?? error))
    }
    await delay(2000)
  }
}

void loop()
