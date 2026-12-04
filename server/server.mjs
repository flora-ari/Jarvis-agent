// Local Today backend (minimal compatible surface).
// - auth on :8788, api+ws on :8787
// - auto-login (phone verification optional)
// - chat via DeepSeek (server-side key)
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { SKILL_CONTENT } from './settings-fixtures.mjs'
import {
  REAL_MODEL_CATALOG, REAL_MODEL_SELECTION, REAL_CUSTOM_CONFIGS, REAL_CHANNELS,
  REAL_DEVICES, REAL_SKILLS, REAL_GUIDES, REAL_PRICING_STATUS, REAL_PRICING_RESETS,
  REAL_CONTACT_US, REAL_GROWTH_CONFIG, REAL_USERS_ME, REAL_BFF_PROFILE, REAL_FEATURE_FLAGS, REAL_CONNECTORS_VIEW, REAL_AUTOMATIONS, REAL_AUTOMATION_TEMPLATES, REAL_BRIEF_PREFERENCES, REAL_BRIEFS, REAL_HEALTH_OVERVIEW, REAL_HEALTH_CONNECTORS, REAL_HEALTH_NOTES, REAL_HEALTH_DEMO_OVERVIEW,
} from './real-fixtures.mjs'
import { VAULT_CONNECTORS, getVaultConfig, buildVaultForm, validateVaultCredentials, connectorToolsFor, executeConnectorTool } from './connector-vaults.mjs'

const SKILLS = REAL_SKILLS.data
const MODEL_CATALOG = REAL_MODEL_CATALOG
const CUSTOM_CONFIGS = JSON.parse(JSON.stringify(REAL_CUSTOM_CONFIGS))
const CHANNELS = JSON.parse(JSON.stringify(REAL_CHANNELS))
const DEVICES = REAL_DEVICES
const CONTACT_US = REAL_CONTACT_US
const MODEL_OPTIONS = {
  schemaVersion: 1,
  display: { title: '模型', description: '选择对话与任务执行使用的模型' },
  selectedOptionId: REAL_MODEL_SELECTION.optionId,
  options: REAL_MODEL_CATALOG.official.items.map((item) => ({
    id: item.optionId,
    disabled: Boolean(item.disabled),
    display: {
      title: item.name,
      description: item.description ?? '',
      availabilityLabel: '',
    },
  })),
}

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const LOG = path.join(ROOT, 'requests.log')
const DATA_DIR = path.join(ROOT, 'data')
const ASSETS_DIR = path.join(ROOT, 'assets')
fs.mkdirSync(DATA_DIR, { recursive: true })
const WECHAT_BRIDGE_FILE = path.join(DATA_DIR, 'wechat-bridge.json')
const WECHAT_BRIDGE_TIMEOUT_MS = 120000
let wechatBridge = { token: '', name: '', lastSeen: 0, connectedAt: '', callbackUrl: '' }
function loadWechatBridge() {
  try {
    const stored = JSON.parse(fs.readFileSync(WECHAT_BRIDGE_FILE, 'utf8'))
    if (stored && typeof stored === 'object') wechatBridge = { ...wechatBridge, ...stored }
  } catch {}
}
function persistWechatBridge() {
  try { fs.writeFileSync(WECHAT_BRIDGE_FILE, JSON.stringify(wechatBridge, null, 2)) } catch {}
}
function wechatBridgeConnected() {
  return Boolean(wechatBridge.token) && Date.now() - Number(wechatBridge.lastSeen || 0) < WECHAT_BRIDGE_TIMEOUT_MS
}
loadWechatBridge()

const WECHAT_OFFICIAL_FILE = path.join(DATA_DIR, 'wechat-official.json')
let wechatOfficial = { verifiedAt: '', lastMessageAt: '', accountName: '' }
function loadWechatOfficial() {
  try {
    const stored = JSON.parse(fs.readFileSync(WECHAT_OFFICIAL_FILE, 'utf8'))
    if (stored && typeof stored === 'object') wechatOfficial = { ...wechatOfficial, ...stored }
  } catch {}
}
function persistWechatOfficial() {
  try { fs.writeFileSync(WECHAT_OFFICIAL_FILE, JSON.stringify(wechatOfficial, null, 2)) } catch {}
}
function wechatOfficialConfigured() {
  return Boolean(process.env.WECHAT_OFFICIAL_TOKEN)
}
function wechatOfficialConnected() {
  return wechatOfficialConfigured() && Boolean(wechatOfficial.verifiedAt)
}
function wechatConnected() {
  return wechatBridgeConnected() || wechatOfficialConnected() || openclawConnected()
}
loadWechatOfficial()
const OPENCLAW_BRIDGE_SECRET = process.env.OPENCLAW_BRIDGE_SECRET ?? ''
let openclawState = { qr: '', qrAt: 0, connected: false, account: '', lastSeen: 0, command: null }
let openclawQrWaiter = null
function openclawAuthorized(req) {
  if (!OPENCLAW_BRIDGE_SECRET) return false
  const supplied = String(req.headers['x-openclaw-secret'] ?? '') || String(req.headers.authorization ?? '').replace(/^Bearer\s+/iu, '')
  return supplied === OPENCLAW_BRIDGE_SECRET
}
function openclawConnected() {
  return Boolean(openclawState.connected) && Date.now() - Number(openclawState.lastSeen || 0) < 120000
}
function waitOpenclawQr(timeoutMs) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => { openclawQrWaiter = null; resolve('') }, timeoutMs)
    openclawQrWaiter = (qr) => { clearTimeout(timer); openclawQrWaiter = null; resolve(qr) }
  })
}
function queueOpenclawCommand(action) {
  openclawState.command = { id: `oc_${Date.now()}`, action, createdAt: Date.now() }
}

const oaTokenCache = { value: '', expiresAt: 0 }
const wechatOfficialMessageIds = new Set()
function wechatOfficialSignature(token, timestamp, nonce) {
  return crypto.createHash('sha1').update([token, timestamp, nonce].sort().join('')).digest('hex')
}
function wechatAesKey() {
  const raw = process.env.WECHAT_OFFICIAL_AES_KEY ?? ''
  if (!raw) throw new Error('WECHAT_OFFICIAL_AES_KEY 未配置')
  const key = Buffer.from(raw + '=', 'base64')
  if (key.length !== 32) throw new Error('WECHAT_OFFICIAL_AES_KEY 长度不正确')
  return key
}
function wechatMsgSignature(token, timestamp, nonce, encrypt) {
  return crypto.createHash('sha1').update([token, timestamp, nonce, encrypt].sort().join('')).digest('hex')
}
function decryptWechatMessage(encrypt) {
  const key = wechatAesKey()
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, key.subarray(0, 16))
  decipher.setAutoPadding(false)
  let buf = Buffer.concat([decipher.update(Buffer.from(encrypt, 'base64')), decipher.final()])
  const pad = buf[buf.length - 1]
  if (pad > 0 && pad <= 32) buf = buf.subarray(0, buf.length - pad)
  const msgLength = buf.readUInt32BE(16)
  const message = buf.subarray(20, 20 + msgLength).toString('utf8')
  const appId = buf.subarray(20 + msgLength).toString('utf8')
  const expected = process.env.WECHAT_OFFICIAL_APPID ?? ''
  if (expected && appId !== expected) throw new Error('微信消息 AppID 不匹配')
  return message
}
function encryptWechatMessage(xml) {
  const key = wechatAesKey()
  const random = crypto.randomBytes(16)
  const msg = Buffer.from(xml, 'utf8')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(msg.length, 0)
  const appId = Buffer.from(process.env.WECHAT_OFFICIAL_APPID ?? '', 'utf8')
  let raw = Buffer.concat([random, length, msg, appId])
  const pad = 32 - (raw.length % 32)
  raw = Buffer.concat([raw, Buffer.alloc(pad, pad)])
  const cipher = crypto.createCipheriv('aes-256-cbc', key, key.subarray(0, 16))
  cipher.setAutoPadding(false)
  return Buffer.concat([cipher.update(raw), cipher.final()]).toString('base64')
}
function wechatEncryptedReply(encrypt, timestamp, nonce) {
  const token = process.env.WECHAT_OFFICIAL_TOKEN ?? ''
  const signature = wechatMsgSignature(token, timestamp, nonce, encrypt)
  return `<xml><Encrypt>${cdata(encrypt)}</Encrypt><MsgSignature>${cdata(signature)}</MsgSignature><TimeStamp>${timestamp}</TimeStamp><Nonce>${cdata(nonce)}</Nonce></xml>`
}
function parseWechatXml(xml, tag) {
  const text = String(xml ?? '')
  const cdataStart = `<${tag}><![CDATA[`
  let start = text.indexOf(cdataStart)
  if (start >= 0) {
    start += cdataStart.length
    const end = text.indexOf(`]]></${tag}>`, start)
    if (end >= 0) return text.slice(start, end)
  }
  const plainStart = `<${tag}>`
  start = text.indexOf(plainStart)
  if (start >= 0) {
    start += plainStart.length
    const end = text.indexOf(`</${tag}>`, start)
    if (end >= 0) return text.slice(start, end)
  }
  return ''
}
function cdata(value) {
  return `<![CDATA[${String(value ?? '').split(']]>').join(']]]]><![CDATA[>')}]]>`
}
function wechatTextReply(toUser, fromUser, text) {
  return `<xml><ToUserName>${cdata(toUser)}</ToUserName><FromUserName>${cdata(fromUser)}</FromUserName><CreateTime>${Math.floor(Date.now() / 1000)}</CreateTime><MsgType>${cdata('text')}</MsgType><Content>${cdata(text)}</Content></xml>`
}
async function getWechatOfficialAccessToken() {
  if (oaTokenCache.value && oaTokenCache.expiresAt > Date.now() + 60000) return oaTokenCache.value
  const appId = process.env.WECHAT_OFFICIAL_APPID ?? ''
  const secret = process.env.WECHAT_OFFICIAL_SECRET ?? ''
  if (!appId || !secret) throw new Error('WECHAT_OFFICIAL_APPID/SECRET 未配置')
  const res = await fetch(`https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${encodeURIComponent(appId)}&secret=${encodeURIComponent(secret)}`)
  const json = await res.json()
  if (!json?.access_token) throw new Error(`获取 access_token 失败：${json?.errmsg ?? res.status}`)
  oaTokenCache.value = json.access_token
  oaTokenCache.expiresAt = Date.now() + Math.max(60, Number(json.expires_in) || 7200) * 1000
  return json.access_token
}
async function sendWechatOfficialText(openid, text) {
  const token = await getWechatOfficialAccessToken()
  const res = await fetch(`https://api.weixin.qq.com/cgi-bin/message/custom/send?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ touser: openid, msgtype: 'text', text: { content: String(text).slice(0, 2000) } }),
  })
  const json = await res.json().catch(() => null)
  if (json?.errcode) throw new Error(`发送客服消息失败：${json.errmsg ?? json.errcode}`)
  return json
}
async function answerWechatOfficialMessage(fromUser, text) {
  const conversationId = `wechat-oa:${fromUser}`
  ensureConversation(conversationId)
  addMessage(conversationId, 'user', text, { originChannel: 'wechat-official', sender: fromUser })
  const history = store.messages
    .filter((message) => message.conversationId === conversationId && message.text)
    .slice(-12)
    .map((message) => ({ role: message.role, content: message.text }))
  const reply = (await runChatWithMcpTools(history)).slice(0, 2000)
  addMessage(conversationId, 'assistant', reply, { originChannel: 'wechat-official' })
  wechatOfficial.lastMessageAt = now()
  persistWechatOfficial()
  return reply
}

fs.mkdirSync(ASSETS_DIR, { recursive: true })

const SEED_DIR = path.join(ROOT, 'seed')
const readSeed = (name) => {
  try { return JSON.parse(fs.readFileSync(path.join(SEED_DIR, name), 'utf8')) } catch { return null }
}
const canonicalSeed = readSeed('canonical-chat.json')
const seededMessages = Array.isArray(canonicalSeed?.canonicalMessages) ? canonicalSeed.canonicalMessages : []
const feedSeed = readSeed('today-feeds-query-cache-v2.json')
const realTodaySeed = readSeed('today-pages-real.json')
const usingRealToday = Array.isArray(realTodaySeed?.batches) && realTodaySeed.batches.length > 0
let seededBatches = usingRealToday ? realTodaySeed.batches : []
if (!seededBatches.length) {
  try {
    const sig = feedSeed?.batches?.[0]?.signature
    if (typeof sig === 'string') seededBatches = JSON.parse(sig)
  } catch { /* ignore */ }
}

// Local .tckb bundles for the recovered Today widgets. The original cloud
// bundles are not available offline, so _tools/make-widget-bundles.mjs bakes
// small local renderers; the page payload must point at their hashes.
const WIDGET_BUNDLE_DIR = path.join(ROOT, 'widget-bundles')
let widgetBundleItems = []
try {
  const raw = JSON.parse(fs.readFileSync(path.join(WIDGET_BUNDLE_DIR, 'index.json'), 'utf8'))
  widgetBundleItems = Array.isArray(raw?.items) ? raw.items : []
} catch { /* not generated yet */ }
const widgetBundleByWidgetId = new Map(widgetBundleItems.map((it) => [it.widgetId, it]))
const widgetBundleByManifestId = new Map(widgetBundleItems.map((it) => [it.manifestId, it]))
const widgetBundleByHash = new Map(widgetBundleItems.map((it) => [it.hash, it]))
function remapWidgetBundles(batches) {
  for (const batch of batches ?? []) {
    for (const widget of batch?.widgets ?? []) {
      if (!widget?.bundle) continue
      const found = widgetBundleByWidgetId.get(widget.id) ?? widgetBundleByManifestId.get(widget.manifest?.id)
      if (!found) continue
      widget.bundle.hash = found.hash
      widget.bundle.bytes = found.bytes
    }
  }
}
if (!usingRealToday) remapWidgetBundles(seededBatches)
const profileSeed = readSeed('today-agent-profile.json')
const seededProfile = profileSeed?.profiles?.find((p) => p && p.profile)?.profile ?? null
const todaySeed = readSeed('today-query-cache.json')
const seededQueries = todaySeed?.queries?.[0]?.clientState?.queries ?? []
const findSeedQuery = (a, b) => seededQueries.find((q) => Array.isArray(q.queryKey) && q.queryKey[0] === a && q.queryKey[1] === b)?.state?.data ?? null
const seededMe = findSeedQuery('user', 'me')
const seededSkills = findSeedQuery('agent', 'skills')
const seededChannels = findSeedQuery('agent', 'channels')
const seededCounters = {
  skills: Array.isArray(seededSkills) ? seededSkills.length : 0,
  channels: Array.isArray(seededChannels) ? seededChannels.length : 0,
  connectors: 1,
  automations: 0,
}

const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL ?? 'http://127.0.0.1:8787').replace(/\/$/u, '')
const ASSET_BASE_URL = `${PUBLIC_BASE_URL}/assets`
const mapAssetUrl = (value) => typeof value === 'string'
  ? value
      .replace(/^https:\/\/assets\.todayai\.cn\//u, `${ASSET_BASE_URL}/`)
      .replace(/^https:\/\/artifacts\.todayai\.cn\//u, `${ASSET_BASE_URL}/`)
      .replace(/^https:\/\/assets\.todayai\.cn$/u, ASSET_BASE_URL)
  : value

function mapAssetsDeep(value) {
  if (typeof value === 'string') return mapAssetUrl(value)
  if (Array.isArray(value)) return value.map(mapAssetsDeep)
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, entry] of Object.entries(value)) out[key] = mapAssetsDeep(entry)
    return out
  }
  return value
}

const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.css': 'text/css',
  '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4', '.html': 'text/html', '.wasm': 'application/wasm',
}

async function serveAsset(req, res, url, headers) {
  const rel = decodeURIComponent(url.pathname.replace(/^\/assets\/?/, ''))
  const safe = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, '')
  const local = path.join(ASSETS_DIR, safe)
  if (local.startsWith(ASSETS_DIR) && fs.existsSync(local) && fs.statSync(local).isFile()) {
    const buf = fs.readFileSync(local)
    return send(res, 200, buf, { ...headers, 'content-type': MIME[path.extname(local).toLowerCase()] ?? 'application/octet-stream' })
  }
  try {
    let upstream = null
    for (const host of ['https://assets.todayai.cn', 'https://artifacts.todayai.cn']) {
      upstream = await fetch(`${host}/${rel.split('/').map(encodeURIComponent).join('/')}`).catch(() => null)
      if (upstream?.ok) break
    }
    if (upstream?.ok) {
      const buf = Buffer.from(await upstream.arrayBuffer())
      fs.mkdirSync(path.dirname(local), { recursive: true })
      fs.writeFileSync(local, buf)
      return send(res, 200, buf, {
        ...headers,
        'content-type': upstream.headers.get('content-type') ?? MIME[path.extname(local).toLowerCase()] ?? 'application/octet-stream',
      })
    }
    return send(res, upstream.status, { error: 'asset_upstream', status: upstream.status }, headers)
  } catch (e) {
    return send(res, 502, { error: 'asset_fetch_failed', message: String(e.message ?? e) }, headers)
  }
}

const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY ?? ''
const DEEPSEEK_BASE = process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com'
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL ?? 'deepseek-chat'
const JWT_SECRET = process.env.LOCAL_JWT_SECRET ?? 'today-local-dev-secret'
const LOGIN_CODE = process.env.LOGIN_CODE ?? ''
const LOCAL_ACCOUNT = (process.env.LOCAL_ACCOUNT ?? '').trim()
const LOCAL_PASSWORD = process.env.LOCAL_PASSWORD ?? ''
// Even partial local credential configuration must disable anonymous issuance.
const LOCAL_AUTH_CONFIGURED = Boolean(process.env.LOCAL_ACCOUNT || LOCAL_PASSWORD)
// Local credentials secure API/WS by default. Only explicit false opts into
// anonymous API/WS development access; empty/invalid flags do not weaken it.
const REQUIRE_AUTH = process.env.REQUIRE_AUTH === 'false' ? false : LOCAL_AUTH_CONFIGURED || process.env.REQUIRE_AUTH === 'true'
const COOKIE_SECURE = process.env.COOKIE_SECURE === 'true'
const IP_ALLOWLIST = process.env.IP_ALLOWLIST === 'true'
const HEALTH_DEMO = process.env.HEALTH_DEMO === 'true'
const ALLOWED_IPS_FILE = path.join(DATA_DIR, 'allowed-ips.json')
const allowedIps = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
try {
  const saved = JSON.parse(fs.readFileSync(ALLOWED_IPS_FILE, 'utf8'))
  if (Array.isArray(saved)) for (const ip of saved) if (typeof ip === 'string') allowedIps.add(ip)
} catch { /* first boot */ }
function persistAllowedIps() {
  try { fs.writeFileSync(ALLOWED_IPS_FILE, JSON.stringify([...allowedIps])) } catch { /* ignore */ }
}
function normalizeIp(value) {
  let ip = String(value ?? '').trim()
  if (ip.startsWith('::ffff:')) ip = ip.slice(7)
  if (ip === '::1') ip = '127.0.0.1'
  return ip
}
function requestIp(req) {
  // nginx sets X-Real-IP from the TCP peer; never trust a client-supplied XFF.
  return normalizeIp(req.headers['x-real-ip'] || req.socket?.remoteAddress || '')
}
function loginAttemptKey(req) {
  // Local password attempts must not trust spoofable forwarding headers.
  // Keep requestIp's reverse-proxy allowlist semantics unchanged elsewhere.
  return LOCAL_AUTH_CONFIGURED ? normalizeIp(req.socket?.remoteAddress || '') : requestIp(req)
}
function allowIp(ip) {
  const normalized = normalizeIp(ip)
  if (!normalized) return
  if (allowedIps.has(normalized)) return
  allowedIps.add(normalized)
  if (allowedIps.size > 50) {
    for (const entry of allowedIps) {
      if (entry !== '127.0.0.1' && entry !== normalized) { allowedIps.delete(entry); break }
    }
  }
  persistAllowedIps()
}
function isIpAllowed(req) {
  return allowedIps.has(requestIp(req))
}

const loginAttempts = new Map()
const LOGIN_MAX_ATTEMPTS = 8
const LOGIN_WINDOW_MS = 10 * 60 * 1000
function loginRateLimited(ip) {
  const entry = loginAttempts.get(ip)
  if (!entry || entry.resetAt < Date.now()) return false
  return entry.count >= LOGIN_MAX_ATTEMPTS
}
function recordLoginFailure(ip) {
  const nowMs = Date.now()
  const entry = loginAttempts.get(ip)
  if (!entry || entry.resetAt < nowMs) loginAttempts.set(ip, { count: 1, resetAt: nowMs + LOGIN_WINDOW_MS })
  else entry.count += 1
}

// Opaque better-auth style session tokens. The desktop client stores one as
// its refresh credential and exchanges it at /api/auth/token for a JWT.
const SESSION_FILE = path.join(DATA_DIR, 'sessions.json')
const sessions = new Map()
try {
  const raw = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'))
  if (Array.isArray(raw)) {
    for (const [token, expiresAt] of raw) {
      if (typeof token === 'string' && Number(expiresAt) > Date.now()) sessions.set(token, Number(expiresAt))
    }
  }
} catch { /* first boot */ }
// Provenance is separate so old session tuples are preserved, not silently
// upgraded. The generation is keyed by the existing JWT secret and encodes
// configuration boundaries unambiguously without storing password material.
const SESSION_AUTH_FILE = path.join(DATA_DIR, 'session-auth-generations.json')
const LOCAL_CREDENTIAL_GENERATION = crypto.createHmac('sha256', JWT_SECRET)
  .update(JSON.stringify(['local-password-session-v1', LOCAL_ACCOUNT, LOCAL_PASSWORD, LOGIN_CODE]))
  .digest('hex')
const sessionAuthGenerations = new Map()
try {
  const raw = JSON.parse(fs.readFileSync(SESSION_AUTH_FILE, 'utf8'))
  if (Array.isArray(raw)) {
    for (const row of raw) {
      if (Array.isArray(row) && row.length === 2 && typeof row[0] === 'string' && typeof row[1] === 'string' && /^[0-9a-f]{64}$/u.test(row[1])) sessionAuthGenerations.set(row[0], row[1])
    }
  }
} catch { /* missing or invalid provenance fails closed in local password mode */ }
function persistSessionAuthGenerations() {
  const temporary = `${SESSION_AUTH_FILE}.${crypto.randomUUID()}.tmp`
  try {
    fs.writeFileSync(temporary, JSON.stringify([...sessionAuthGenerations]), { mode: 0o600, flag: 'wx', flush: true })
    fs.renameSync(temporary, SESSION_AUTH_FILE)
  } finally {
    try { fs.unlinkSync(temporary) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
}
function persistSessions() {
  try { fs.writeFileSync(SESSION_FILE, JSON.stringify([...sessions])) } catch { /* ignore */ }
}
function issueSessionToken(passwordVerified = false) {
  const token = crypto.randomBytes(32).toString('base64url')
  sessions.set(token, Date.now() + 30 * 86400000)
  if (sessions.size > 200) {
    for (const [key, exp] of sessions) if (exp < Date.now()) sessions.delete(key)
  }
  persistSessions()
  if (passwordVerified) {
    sessionAuthGenerations.set(token, LOCAL_CREDENTIAL_GENERATION)
    try { persistSessionAuthGenerations() }
    catch {
      sessionAuthGenerations.delete(token)
      sessions.delete(token)
      persistSessions()
      throw new Error('Unable to persist authenticated session')
    }
  }
  return token
}
function validSessionToken(token) {
  if (typeof token !== 'string') return false
  const exp = sessions.get(token)
  if (!exp) return false
  if (exp < Date.now()) { sessions.delete(token); persistSessions(); return false }
  return true
}

const USER = {
  id: process.env.LOCAL_USER_ID ?? 'uzoVf70fnaWI19MxW7VHbXBABEndkvMZ',
  name: process.env.LOCAL_USER_NAME ?? 'sheep',
  email: 'local@today.local',
  phoneNumber: '+8613800000000',
  emailVerified: true,
  image: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

const now = () => new Date().toISOString()
const uid = (p = 'id') => `${p}_${crypto.randomUUID()}`

function logRequest(req, host, status, extra) {
  try {
    fs.appendFileSync(LOG, JSON.stringify({
      ts: now(), host, method: req.method, url: req.url, status, ...extra,
    }) + '\n')
  } catch { /* ignore */ }
}

function b64url(buf) {
  return Buffer.from(buf).toString('base64url')
}
function signJwt(payload) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${sig}`
}
function issueAccessToken() {
  const iat = Math.floor(Date.now() / 1000)
  return signJwt({
    sub: USER.id, iat, exp: iat + 86400, aud: 'https://api.todayai.cn', iss: 'local-auth',
  })
}

function verifyJwt(token) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, body, sig] = parts
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url')
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  let payload
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) } catch { return null }
  if (!payload || payload.sub !== USER.id) return null
  if (typeof payload.exp === 'number' && payload.exp < Math.floor(Date.now() / 1000)) return null
  return payload
}

function tokenFromRequest(req) {
  const auth = req.headers.authorization ?? ''
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (bearer) return bearer
  const cookie = req.headers.cookie ?? ''
  const match = cookie.match(/(?:^|;\s*)better-auth\.session_token=([^;]+)/u)
  try { return match ? decodeURIComponent(match[1]) : '' } catch { return '' }
}

function validPasswordSessionToken(token) {
  return Boolean(LOCAL_ACCOUNT && LOCAL_PASSWORD) && validSessionToken(token) &&
    sessionAuthGenerations.get(token) === LOCAL_CREDENTIAL_GENERATION
}

function isAuthorized(req) {
  const token = tokenFromRequest(req)
  return Boolean(verifyJwt(token)) || (LOCAL_AUTH_CONFIGURED ? validPasswordSessionToken(token) : validSessionToken(token))
}

function authSessionAllowed(req) {
  // Local mode needs a revocable session verified against this credential
  // generation, never an old anonymous session, API JWT or allowlisted IP.
  if (LOCAL_AUTH_CONFIGURED) return validPasswordSessionToken(tokenFromRequest(req))
  return !LOGIN_CODE || isAuthorized(req)
}

function sessionCookie(token) {
  const attrs = [`better-auth.session_token=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', 'Max-Age=2592000']
  if (COOKIE_SECURE) attrs.push('Secure', 'SameSite=None')
  else attrs.push('SameSite=Lax')
  return attrs.join('; ')
}

function send(res, status, body, headers = {}) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)
  res.writeHead(status, {
    'content-type': typeof body === 'object' && !Buffer.isBuffer(body) ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  })
  res.end(data)
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = []
    let size = 0
    req.on('data', (c) => {
      size += c.length
      if (size <= 2 * 1024 * 1024) chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', () => resolve(''))
  })
}

function corsHeaders(req, extra = {}) {
  const origin = req.headers.origin
  return {
    'access-control-allow-origin': origin ?? '*',
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,PROPFIND,OPTIONS',
    'access-control-allow-headers': req.headers['access-control-request-headers'] ?? 'authorization,content-type,x-requested-with,x-app-version,x-today-traffic-lane',
    'access-control-expose-headers': 'set-cookie,x-request-id',
    vary: 'Origin',
    ...extra,
  }
}

const ok = (data) => ({ success: true, code: 'common.ok', message: 'ok', data })
const fail = (code, message, status = 400) => ({ status, body: { success: false, code, message } })

const isPublicApiPath = (p) =>
  p === '/health' ||
  p === '/bridge/wechat/official' ||
  p.startsWith('/MP_verify_') ||
  p.startsWith('/assets/') ||
  p.startsWith('/__disabled_posthog') ||
  p.startsWith('/v1/client/') ||
  p === '/v1/config' || p === '/v1/feature-flags' || p === '/v1/llm/models' ||
  p.startsWith('/v1/pricing/') ||
  p === '/v1/object-feedbacks/config' ||
  p === '/v1/users/me/protocol-capabilities' ||
  p === '/v1/agents/default/avatar-generation/status' ||
  p === '/v1/agent-indicator' ||
  p === '/v1/ws-ticket' || p === '/ws-ticket' ||
  p === '/registry/devices' || p === '/v1/devices' ||
  p === '/v1/scheduled-actions' || p === '/v1/unread-status' ||
  p === '/v1/user-indicators'

const isPublicIpPath = (p) =>
  p === '/health' ||
  p === '/bridge/wechat/official' ||
  p.startsWith('/MP_verify_') ||
  p.startsWith('/assets/') ||
  p.startsWith('/__disabled_posthog') ||
  p.startsWith('/v1/client/') ||
  p === '/v1/config' || p === '/v1/feature-flags' || p === '/v1/llm/models' ||
  p.startsWith('/v1/pricing/') ||
  p === '/v1/object-feedbacks/config' ||
  p === '/v1/users/me/protocol-capabilities' ||
  p === '/v1/agents/default/avatar-generation/status' ||
  p === '/v1/agent-indicator'

// ---------- in-memory store ----------
const wsTickets = new Map()
const skillEnabled = new Map(SKILLS.map((s) => [s.name, s.enabled]))
let modelSelection = { ...REAL_MODEL_SELECTION }
let selectedModelOption = MODEL_OPTIONS.selectedOptionId
const modelRuntimeConfigs = new Map()
const profileState = { preferredName: null, avatarUrl: null }
const mcpServers = []
const localAutomations = []
const LOCAL_AUTOMATIONS_FILE = path.join(DATA_DIR, 'local-automations.json')
try {
  const saved = JSON.parse(fs.readFileSync(LOCAL_AUTOMATIONS_FILE, 'utf8'))
  if (Array.isArray(saved)) localAutomations.push(...saved)
} catch {}
function persistLocalAutomations() {
  try { fs.writeFileSync(LOCAL_AUTOMATIONS_FILE, JSON.stringify(localAutomations, null, 2)) } catch {}
}
let mcpSeq = 0
const connectorCredentials = new Map()
const CONNECTOR_CRED_FILE = path.join(DATA_DIR, 'connector-credentials.json')
const mcpOperations = new Map()
const HEALTH_DEMO_GROUPS = {
  selectedGroup: 'sleep',
  items: [
    { key: 'sleep', displayName: '睡眠', count: 11, available: true },
    { key: 'recovery', displayName: '恢复', count: 12, available: true },
    { key: 'activity', displayName: '活动', count: 9, available: true },
    { key: 'stress', displayName: '压力', count: 6, available: true },
  ],
}
const HEALTH_DEMO_METRICS = [
  { key: 'sleep-duration', title: '睡眠时长', icon: { name: 'moon', tone: 'purple', color: '#5e4ff0' }, primary: { type: 'time', value: '25200', unit: 's' }, visualization: { type: 'bars', data: [6.2, 7.1, 6.8, 7.5, 7.2, 7.4, 7.23].map((value, i) => ({ label: String(i + 1), value })) }, footer: [{ text: '7 天平均' }], state: 'ready' },
  { key: 'resting-heart-rate', title: '静息心率', icon: { name: 'heart', tone: 'orange', color: '#ff8726' }, primary: { type: 'common', value: '56', unit: 'bpm' }, visualization: { type: 'line', data: [61, 59, 58, 57, 58, 55, 56].map((value, i) => ({ label: String(i + 1), value })) }, footer: [{ text: '在正常范围内' }], state: 'ready' },
  { key: 'hrv', title: 'HRV', icon: { name: 'pulse', tone: 'green', color: '#31c65a' }, primary: { type: 'common', value: '48', unit: 'ms' }, visualization: { type: 'line', data: [38, 44, 41, 49, 46, 52, 48].map((value, i) => ({ label: String(i + 1), value })) }, footer: [{ text: '+4 ms vs baseline' }], state: 'ready' },
  { key: 'steps', title: '步数', icon: { name: 'figure-walk', tone: 'yellow', color: '#ffcd05' }, primary: { type: 'common', value: '9842', unit: '' }, visualization: { type: 'bars', data: [6200, 8100, 7600, 10500, 9200, 11200, 9842].map((value, i) => ({ label: String(i + 1), value })) }, footer: [{ text: '高于目标 1842 步' }], state: 'ready' },
]

let healthImport = null
try { healthImport = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'health-import.json'), 'utf8')) } catch { /* no import */ }
function buildHealthFromImport() {
  const days = Array.isArray(healthImport?.days) ? healthImport.days.slice(-7) : []
  const latest = days.at(-1) ?? {}
  const values = (key) => days.map((d) => ({ label: d.date?.slice(5) ?? '', value: d[key] ?? 0 }))
  const overview = JSON.parse(JSON.stringify(REAL_HEALTH_OVERVIEW))
  overview.metricCount = 4
  overview.enableHealthReport = true
  const map = Object.fromEntries(overview.sections.keySignals.items.map((x) => [x.key, x]))
  if (map.sleep) Object.assign(map.sleep, {
    primary: { type: 'time', value: String(latest.sleepSeconds ?? 0), unit: 's' },
    visualization: { type: 'bars', data: values('sleepSeconds') }, footer: [{ text: '最近 7 天' }], state: 'ready',
  })
  if (map.restingHeartRate) Object.assign(map.restingHeartRate, {
    primary: { type: 'common', value: String(Math.round(latest.restingHeartRate ?? 0)), unit: '次/分' },
    visualization: { type: 'line', data: values('restingHeartRate') }, footer: [{ text: '最近 7 天' }], state: 'ready',
  })
  if (map.hrv) Object.assign(map.hrv, {
    primary: { type: 'common', value: String(Math.round(latest.hrv ?? 0)), unit: '毫秒' },
    visualization: { type: 'line', data: values('hrv') }, footer: [{ text: '最近 7 天' }], state: 'ready',
  })
  if (map.steps) Object.assign(map.steps, {
    primary: { type: 'common', value: String(latest.steps ?? 0), unit: '步' },
    visualization: { type: 'bars', data: values('steps') }, footer: [{ text: '最近 7 天' }], state: 'ready',
  })
  overview.sections.recentReports = { state: 'empty', items: [] }
  overview.sections.htmlReports = { state: 'empty', items: [] }
  const metrics = [
    { key: 'sleep-duration', title: '睡眠时长', icon: map.sleep?.icon, primary: map.sleep?.primary, visualization: map.sleep?.visualization, footer: map.sleep?.footer, state: 'ready' },
    { key: 'resting-heart-rate', title: '静息心率', icon: map.restingHeartRate?.icon, primary: map.restingHeartRate?.primary, visualization: map.restingHeartRate?.visualization, footer: map.restingHeartRate?.footer, state: 'ready' },
    { key: 'hrv', title: 'HRV', icon: map.hrv?.icon, primary: map.hrv?.primary, visualization: map.hrv?.visualization, footer: map.hrv?.footer, state: 'ready' },
    { key: 'steps', title: '步数', icon: map.steps?.icon, primary: map.steps?.primary, visualization: map.steps?.visualization, footer: map.steps?.footer, state: 'ready' },
  ]
  return { overview, metrics }
}

const briefPrefs = JSON.parse(JSON.stringify(REAL_BRIEF_PREFERENCES))
const briefsState = JSON.parse(JSON.stringify(REAL_BRIEFS))
try {
  const saved = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'profile.json'), 'utf8'))
  if (saved && typeof saved === 'object') Object.assign(profileState, saved)
} catch { /* first boot */ }
function persistProfileState() {
  try { fs.writeFileSync(path.join(DATA_DIR, 'profile.json'), JSON.stringify(profileState)) } catch { /* ignore */ }
}
const MEMORY_ENTRIES_FILE = path.join(DATA_DIR, 'memory-entries.json')
const memoryEntries = []
try {
  const saved = JSON.parse(fs.readFileSync(MEMORY_ENTRIES_FILE, 'utf8'))
  if (Array.isArray(saved)) memoryEntries.push(...saved)
} catch {}
function persistMemoryEntries() {
  try { fs.writeFileSync(MEMORY_ENTRIES_FILE, JSON.stringify(memoryEntries, null, 2)) } catch {}
}
function memoryFullContent() {
  const base = seededProfile?.userFacts ?? ''
  if (!memoryEntries.length) return base
  const section = memoryEntries
    .slice()
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .map((entry) => `### ${entry.title}\n${entry.content}`)
    .join('\n\n')
  return `${base}\n\n### ClawBot 新记忆\n${section}`
}
const store = {
  conversations: [],
  messages: [],
  memories: [],
  todayBatches: [],
  devices: [],
}
const CLAWBOT_MESSAGES_FILE = path.join(DATA_DIR, 'clawbot-messages.json')
try {
  const saved = JSON.parse(fs.readFileSync(CLAWBOT_MESSAGES_FILE, 'utf8'))
  if (Array.isArray(saved)) store.messages.push(...saved)
} catch {}
function persistClawbotMessages() {
  try {
    const items = store.messages.filter((m) => m.originChannel === 'wechat-clawbot')
    fs.writeFileSync(CLAWBOT_MESSAGES_FILE, JSON.stringify(items.slice(-500), null, 2))
  } catch {}
}
function ensureConversation(id) {
  let c = store.conversations.find((x) => x.id === id)
  if (!c) {
    c = { id, title: '新的对话', createdAt: now(), updatedAt: now() }
    store.conversations.unshift(c)
  }
  return c
}
let messageSeq = 0
let wsSeq = 0
const wsClients = new Set()

function addMessage(conversationId, role, text, extra = {}) {
  messageSeq += 1
  const ts = now()
  const m = {
    id: uid('msg'), conversationId, threadId: 'local-thread', cursor: String(messageSeq),
    role, state: 'completed', isFinal: true, ...extra,
    createdAt: ts, updatedAt: ts,
    body: { parts: [{ messageType: 'text', content: { text } }] },
    text,
  }
  store.messages.push(m)
  return m
}

function broadcastEvent(event, data) {
  wsSeq += 1
  const frame = JSON.stringify({
    type: 'event.push',
    id: uid('evt'),
    seq: wsSeq,
    timestamp: now(),
    payload: { event, data },
  })
  for (const ws of wsClients) {
    try { ws.send(frame) } catch { /* ignore */ }
  }
}

async function respondToChat(text, conversationId, userMsg) {
  try {
    const history = store.messages
      .filter((m) => m.conversationId === conversationId && m.text)
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.text }))
    const reply = await runChatWithMcpTools(history.length ? history : [{ role: 'user', content: text || '你好' }])
    const assistant = addMessage(conversationId, 'assistant', reply, {
      originClientMessageId: userMsg?.clientMessageId,
    })
    broadcastEvent('chat.message_ready.v2', {
      messageProtocolVersion: 'canonical-v1',
      conversationId,
      message: assistant,
      needPull: false,
    })
    broadcastEvent('chat.run_completed.v2', {
      messageProtocolVersion: 'canonical-v1',
      conversationId,
      threadId: assistant.threadId,
      messageId: assistant.id,
      response: reply,
      expectedDeliveryCount: 1,
    })
  } catch (e) {
    const message = `本地模型调用失败：${String(e.message ?? e)}`
    const assistant = addMessage(conversationId, 'assistant', message, {
      originClientMessageId: userMsg?.clientMessageId,
    })
    broadcastEvent('chat.message_ready.v2', {
      messageProtocolVersion: 'canonical-v1',
      conversationId,
      message: assistant,
      needPull: false,
    })
  }
}

// ---------- model provider (OpenAI-compatible) ----------
const CHAT_BASE = process.env.CHAT_BASE_URL ?? DEEPSEEK_BASE
const CHAT_KEY = process.env.CHAT_API_KEY ?? DEEPSEEK_KEY
const CHAT_MODEL = process.env.CHAT_MODEL ?? DEEPSEEK_MODEL

function resolveChatProvider() {
  const selection = selectedModelOption || modelSelection?.optionId || ''
  try {
    const providers = JSON.parse(process.env.CHAT_PROVIDERS ?? '{}')
    const config = providers?.[selection]
    if (config?.baseUrl && config?.model) {
      return { baseUrl: String(config.baseUrl), apiKey: String(config.apiKey ?? CHAT_KEY), model: String(config.model) }
    }
  } catch {}
  const custom = (CUSTOM_CONFIGS?.items ?? []).find((item) => item.optionId === selection || item.configId === selection)
  const runtime = custom ? modelRuntimeConfigs.get(custom.configId) : null
  if (custom && runtime?.baseUrl) {
    return {
      baseUrl: String(runtime.baseUrl),
      apiKey: String(runtime.apiKey ?? CHAT_KEY),
      model: String(runtime.model || custom.models?.[0]?.modelId || CHAT_MODEL),
    }
  }
  return { baseUrl: CHAT_BASE, apiKey: CHAT_KEY, model: CHAT_MODEL }
}

function normalizeChatMessage(message) {
  const out = { role: message.role, content: message.content ?? null }
  if (message.name) out.name = message.name
  if (message.tool_calls) out.tool_calls = message.tool_calls
  if (message.tool_call_id) out.tool_call_id = message.tool_call_id
  return out
}

async function chatCompletion(messages, tools) {
  const provider = resolveChatProvider()
  if (!provider.apiKey) throw new Error('DEEPSEEK_API_KEY / CHAT_API_KEY is not configured')
  const payload = {
    model: provider.model,
    messages: messages.map(normalizeChatMessage),
    stream: false,
  }
  if (Array.isArray(tools) && tools.length) {
    payload.tools = tools
    payload.tool_choice = 'auto'
  }
  const res = await fetch(`${provider.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${provider.apiKey}` },
    body: JSON.stringify(payload),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`model ${res.status}: ${text.slice(0, 500)}`)
  const json = JSON.parse(text)
  return json.choices?.[0]?.message ?? { role: 'assistant', content: '' }
}

async function deepseek(messages, tools) {
  const message = await chatCompletion(messages, tools)
  return message.content ?? ''
}

function extractText(body) {
  if (!body || typeof body !== 'object') return ''
  if (typeof body.text === 'string') return body.text
  if (typeof body.content === 'string') return body.content
  if (body.body && Array.isArray(body.body.parts)) {
    return body.body.parts.map((p) => {
      if (typeof p?.text === 'string') return p.text
      if (typeof p?.content?.text === 'string') return p.content.text
      if (typeof p?.content === 'string') return p.content
      return ''
    }).join('')
  }
  if (Array.isArray(body.parts)) return body.parts.map((p) => p?.text ?? p?.content ?? '').join('')
  if (Array.isArray(body.content)) return body.content.map((p) => p?.text ?? '').join('')
  if (Array.isArray(body.messages)) return body.messages.at(-1)?.content ?? ''
  return ''
}

// ---------- handlers ----------

// ---------- MCP client helpers ----------
const MCP_PROBE_TIMEOUT_MS = 8000

function safeHostname(endpoint) {
  try { return new URL(endpoint).hostname } catch { return 'Custom MCP' }
}

function resolveMcpEndpoint(body) {
  const direct = String(body?.endpoint ?? body?.url ?? '').trim()
  if (/^https?:\/\//u.test(direct)) return direct
  const raw = String(body?.configJson ?? body?.config ?? '').trim()
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      const first = parsed?.mcpServers && typeof parsed.mcpServers === 'object'
        ? Object.values(parsed.mcpServers)[0]
        : parsed
      const url = first?.url ?? first?.endpoint ?? first?.serverUrl
      if (typeof url === 'string' && /^https?:\/\//u.test(url)) return url
    } catch {}
  }
  return ''
}

function parseMcpRpc(text) {
  for (const line of String(text ?? '').split(/\r?\n/u)) {
    if (!line.startsWith('data:')) continue
    try {
      const value = JSON.parse(line.slice(5).trim())
      if (value?.result || value?.error) return value
    } catch {}
  }
  try { return JSON.parse(text) } catch { return null }
}

async function probeMcpEndpoint(endpoint, extraHeaders = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MCP_PROBE_TIMEOUT_MS)
  const baseHeaders = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18',
    ...extraHeaders,
  }
  try {
    const initRes = await fetch(endpoint, {
      method: 'POST',
      headers: baseHeaders,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Today', version: '1.28.1' } } }),
      signal: controller.signal,
    })
    if (initRes.status === 401 || initRes.status === 403) return { authRequired: true, serverName: '', tools: [] }
    if (!initRes.ok) throw new Error(`HTTP ${initRes.status}`)
    const sessionId = initRes.headers.get('mcp-session-id') || ''
    const initJson = parseMcpRpc(await initRes.text())
    if (initJson?.error) throw new Error(initJson.error.message || 'MCP initialize failed')
    const headers = sessionId ? { ...baseHeaders, 'mcp-session-id': sessionId } : baseHeaders
    await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }), signal: controller.signal }).catch(() => {})
    const toolsRes = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }), signal: controller.signal })
    if (toolsRes.status === 401 || toolsRes.status === 403) return { authRequired: true, serverName: String(initJson?.result?.serverInfo?.name ?? ''), tools: [] }
    if (!toolsRes.ok) throw new Error(`HTTP ${toolsRes.status}`)
    const toolsJson = parseMcpRpc(await toolsRes.text())
    if (toolsJson?.error) throw new Error(toolsJson.error.message || 'MCP tools/list failed')
    const tools = Array.isArray(toolsJson?.result?.tools)
      ? toolsJson.result.tools.map((tool) => ({
          name: String(tool?.name ?? ''),
          description: String(tool?.description ?? ''),
          inputSchema: tool?.inputSchema && typeof tool.inputSchema === 'object' ? tool.inputSchema : { type: 'object', properties: {} },
        })).filter((tool) => tool.name)
      : []
    return {
      authRequired: false,
      serverName: String(initJson?.result?.serverInfo?.name ?? ''),
      protocolVersion: String(initJson?.result?.protocolVersion ?? ''),
      tools,
    }
  } finally {
    clearTimeout(timer)
  }
}

function createMcpServer({ name, endpoint, authMode, icon, description }) {
  const id = `mcp_${++mcpSeq}_${Date.now().toString(36)}`
  return {
    id,
    connectorId: `custom_mcp:${id}`,
    name,
    description: description || '',
    icon: icon ?? null,
    endpoint,
    authMode,
    authState: 'ready',
    runtimeState: 'available',
    credentialConfigured: authMode === 'manual',
    configRevision: 1,
    selectionRevision: 1,
    tools: [],
    lastErrorCode: null,
    createdAt: now(),
    updatedAt: now(),
  }
}

function mcpServerView(raw) {
  return {
    id: raw.id,
    connectorId: raw.connectorId,
    name: raw.name,
    description: raw.description || '',
    icon: raw.icon ?? null,
    endpoint: raw.endpoint,
    authMode: raw.authMode,
    authState: raw.authState,
    runtimeState: raw.runtimeState,
    configRevision: raw.configRevision,
    selectionRevision: raw.selectionRevision,
  }
}

function issueMcpOperation(serverId, stage = 'completed') {
  const operation = {
    id: `mcp_op_${++mcpSeq}_${Date.now().toString(36)}`,
    serverId,
    state: 'succeeded',
    stage,
    errorCode: null,
    result: null,
  }
  mcpOperations.set(operation.id, operation)
  return operation
}

async function refreshMcpTools(raw) {
  const probe = await probeMcpEndpoint(raw.endpoint, mcpAuthHeaders(raw))
  raw.tools = probe.tools ?? []
  raw.authState = probe.authRequired ? 'authRequired' : 'ready'
  raw.runtimeState = probe.authRequired ? 'unavailable' : 'available'
  raw.lastErrorCode = null
  raw.updatedAt = now()
  persistMcpServers()
  return probe
}

// ---------- MCP tool calling ----------
const mcpSessions = new Map()
let mcpRpcId = 0
const MCP_TOOL_TIMEOUT_MS = 20000

function toolSegment(value, max = 24) {
  const cleaned = String(value ?? 'tool').replace(/[^A-Za-z0-9_-]/gu, '_').replace(/^_+|_+$/gu, '')
  return (cleaned || 'tool').slice(0, max)
}

function normalizeToolParameters(schema) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return { type: 'object', properties: {} }
  if (schema.type !== 'object') return { type: 'object', properties: {} }
  return { ...schema, properties: schema.properties && typeof schema.properties === 'object' ? schema.properties : {} }
}

function buildMcpToolCatalog() {
  const tools = []
  const byName = new Map()
  for (const raw of mcpServers) {
    if (!raw || raw.runtimeState !== 'available' || !Array.isArray(raw.tools)) continue
    const serverSegment = toolSegment(raw.name || raw.id)
    for (const tool of raw.tools) {
      if (!tool?.name) continue
      const base = `mcp__${serverSegment}__${toolSegment(tool.name)}`.slice(0, 64)
      let name = base
      let suffix = 2
      while (byName.has(name)) name = `${base.slice(0, 60)}_${suffix++}`
      byName.set(name, { server: raw, toolName: tool.name })
      tools.push({
        type: 'function',
        function: {
          name,
          description: `[${raw.name}] ${String(tool.description || tool.name).slice(0, 900)}`,
          parameters: normalizeToolParameters(tool.inputSchema),
        },
      })
    }
  }
  for (const [connectorId, record] of connectorCredentials) {
    const config = getVaultConfig(connectorId)
    if (!config || !record?.values) continue
    const serverSegment = toolSegment(config.name || connectorId)
    for (const tool of connectorToolsFor(connectorId)) {
      const base = `connector__${toolSegment(connectorId)}__${toolSegment(tool.name)}`.slice(0, 64)
      let name = base
      let suffix = 2
      while (byName.has(name)) name = `${base.slice(0, 60)}_${suffix++}`
      byName.set(name, { connectorId, toolName: tool.name, credentials: record.values })
      tools.push({
        type: 'function',
        function: {
          name,
          description: `[${config.name}] ${String(tool.description || tool.name).slice(0, 900)}`,
          parameters: normalizeToolParameters(tool.parameters),
        },
      })
    }
  }
  return { tools, byName }
}

async function mcpPost(raw, headers, body, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(raw.endpoint, {
      method: 'POST',
      headers: { ...headers, ...mcpAuthHeaders(raw) },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

async function initMcpSession(raw) {
  const baseHeaders = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18',
  }
  const res = await mcpPost(raw, baseHeaders, {
    jsonrpc: '2.0',
    id: ++mcpRpcId,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'Today', version: '1.28.1' } },
  }, MCP_TOOL_TIMEOUT_MS)
  if (!res.ok) throw new Error(`MCP HTTP ${res.status}`)
  const sessionId = res.headers.get('mcp-session-id') || ''
  const json = parseMcpRpc(await res.text())
  if (json?.error) throw new Error(json.error.message || 'MCP initialize failed')
  const headers = sessionId ? { ...baseHeaders, 'mcp-session-id': sessionId } : baseHeaders
  await mcpPost(raw, headers, { jsonrpc: '2.0', method: 'notifications/initialized' }, MCP_TOOL_TIMEOUT_MS).catch(() => {})
  const session = { sessionId, protocolVersion: String(json?.result?.protocolVersion ?? '') }
  mcpSessions.set(raw.id, session)
  return session
}

async function mcpRpc(raw, method, params) {
  let session = mcpSessions.get(raw.id)
  if (!session) session = await initMcpSession(raw)
  const baseHeaders = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': '2025-06-18',
  }
  const call = async (current) => {
    const headers = current.sessionId ? { ...baseHeaders, 'mcp-session-id': current.sessionId } : baseHeaders
    return await mcpPost(raw, headers, { jsonrpc: '2.0', id: ++mcpRpcId, method, params }, MCP_TOOL_TIMEOUT_MS)
  }
  let res = await call(session)
  if (res.status === 404 && session.sessionId) {
    mcpSessions.delete(raw.id)
    session = await initMcpSession(raw)
    res = await call(session)
  }
  if (!res.ok) throw new Error(`MCP HTTP ${res.status}`)
  const json = parseMcpRpc(await res.text())
  if (json?.error) throw new Error(json.error.message || `MCP ${method} failed`)
  return json?.result
}

function formatMcpResult(result) {
  const parts = []
  if (Array.isArray(result?.content)) {
    for (const item of result.content) {
      if (item?.type === 'text' && typeof item.text === 'string') parts.push(item.text)
      else if (item?.type === 'resource' && item.resource) {
        if (typeof item.resource.text === 'string') parts.push(item.resource.text)
        else if (item.resource.uri) parts.push(`[resource ${item.resource.uri}]`)
      } else if (item?.type) parts.push(`[${item.type}]`)
    }
  }
  if (result?.structuredContent != null) {
    try { parts.push(JSON.stringify(result.structuredContent)) } catch {}
  }
  const text = parts.join('\n').trim()
  return (text || JSON.stringify(result ?? null) || '工具没有返回内容').slice(0, 6000)
}

async function callMcpTool(raw, toolName, args) {
  const result = await mcpRpc(raw, 'tools/call', { name: toolName, arguments: args && typeof args === 'object' ? args : {} })
  if (result?.isError) return `工具返回错误：${formatMcpResult(result)}`
  return formatMcpResult(result)
}

async function runChatWithMcpTools(messages, options = {}) {
  const catalog = buildMcpToolCatalog()
  if (!catalog.tools.length) return await deepseek(messages)
  const working = messages.map((message) => ({ ...message }))
  if (working[0]?.role !== 'system') {
    working.unshift({ role: 'system', content: '你可以调用已连接的 MCP 工具来完成任务。需要时先调用工具，再依据工具返回的结果回答；不要编造工具结果。' })
  }
  const maxRounds = Number.isInteger(options.maxRounds) ? options.maxRounds : 4
  for (let round = 0; round < maxRounds; round += 1) {
    let message
    try {
      message = await chatCompletion(working, catalog.tools)
    } catch (error) {
      if (round === 0 && /tool|function|unsupported|400/iu.test(String(error?.message ?? error))) {
        return await deepseek(working)
      }
      throw error
    }
    const calls = Array.isArray(message.tool_calls) ? message.tool_calls : []
    if (!calls.length) return message.content ?? ''
    working.push({ role: 'assistant', content: message.content ?? null, tool_calls: calls })
    for (const call of calls) {
      const target = catalog.byName.get(call?.function?.name)
      let content = ''
      try {
        if (!target) throw new Error(`未知工具 ${call?.function?.name ?? ''}`)
        let args = {}
        if (call.function.arguments) args = JSON.parse(call.function.arguments)
        content = target.connectorId
          ? await executeConnectorTool(target.connectorId, target.toolName, target.credentials, args)
          : await callMcpTool(target.server, target.toolName, args)
      } catch (error) {
        content = `工具调用失败：${String(error?.message ?? error)}`
      }
      working.push({ role: 'tool', tool_call_id: call.id, content })
    }
  }
  return await deepseek(working)
}


const mcpCredentials = new Map()
const MCP_CRED_FILE = path.join(DATA_DIR, 'mcp-credentials.json')

function loadMcpCredentials() {
  try {
    const stored = JSON.parse(fs.readFileSync(MCP_CRED_FILE, 'utf8'))
    if (!stored || typeof stored !== 'object') return
    for (const [id, credential] of Object.entries(stored)) {
      if (credential && typeof credential === 'object') mcpCredentials.set(id, credential)
    }
  } catch {}
}

function persistMcpCredentials() {
  try { fs.writeFileSync(MCP_CRED_FILE, JSON.stringify(Object.fromEntries(mcpCredentials), null, 2)) } catch {}
}

function mcpAuthHeaders(raw) {
  const credential = mcpCredentials.get(raw?.id)
  const headers = {}
  if (!credential) return headers
  if (credential.kind === 'bearer' && credential.secret) {
    headers.authorization = `Bearer ${credential.secret}`
  } else if (credential.kind === 'apiKeyHeader' && credential.headerName && credential.secret) {
    headers[String(credential.headerName).toLowerCase()] = String(credential.secret)
  } else if (credential.kind === 'customHeaders' && Array.isArray(credential.headers)) {
    for (const header of credential.headers) {
      if (header?.name) headers[String(header.name).toLowerCase()] = String(header.value ?? '')
    }
  }
  return headers
}

loadMcpCredentials()

function loadConnectorCredentials() {
  try {
    const stored = JSON.parse(fs.readFileSync(CONNECTOR_CRED_FILE, 'utf8'))
    if (!stored || typeof stored !== 'object') return
    for (const [id, credential] of Object.entries(stored)) {
      if (credential && typeof credential === 'object' && credential.values) connectorCredentials.set(id, credential)
    }
  } catch {}
}

function persistConnectorCredentials() {
  try { fs.writeFileSync(CONNECTOR_CRED_FILE, JSON.stringify(Object.fromEntries(connectorCredentials), null, 2)) } catch {}
}

function findCatalogConnector(id) {
  return (REAL_CONNECTORS_VIEW.items ?? []).find((item) => item.id === id) ?? null
}

function connectorCredentialStatus(id) {
  const stored = connectorCredentials.get(id) ?? null
  const config = getVaultConfig(id)
  const fields = config?.fields ?? []
  const values = stored?.values ?? {}
  const missingRequiredFields = fields.filter((field) => field.required && !String(values[field.key] ?? '').trim()).map((field) => field.key)
  const fieldStates = Object.fromEntries(fields.map((field) => [field.key, values[field.key] ? 'configured' : 'missing']))
  return {
    connected: Boolean(stored),
    configured: Boolean(stored),
    status: stored ? 'active' : null,
    missingRequiredFields: stored ? [] : missingRequiredFields,
    fieldStates,
    verifiedAt: stored?.verifiedAt ?? null,
    updatedAt: stored?.updatedAt ?? null,
    ...(stored ? { verificationStatus: 'verified' } : {}),
  }
}

function connectorViewFromCatalog(item) {
  const view = mapAssetsDeep(JSON.parse(JSON.stringify(item)))
  const config = getVaultConfig(view.id)
  const stored = connectorCredentials.get(view.id) ?? null
  if (config) {
    view.authMethod = 'vault'
    view.manualCredentialForm = buildVaultForm(view.id)
    view.connectable = true
    view.comingSoon = false
    view.connected = Boolean(stored)
    view.oauthConnected = false
    view.managedConnected = false
    view.deviceConnected = false
    view.isOnline = Boolean(stored)
    view.connectionState = stored ? 'connected' : 'not_connected'
  } else {
    const platforms = Array.isArray(view.platforms) ? view.platforms : []
    const isDeviceConnector = platforms.some((platform) => ['windows', 'macos', 'linux', 'ios', 'android', 'harmonyos'].includes(platform)) && !platforms.includes('cloud')
    view.connectable = isDeviceConnector ? Boolean(item.connectable) : false
    view.comingSoon = isDeviceConnector ? false : true
    view.connected = false
    view.oauthConnected = false
    view.managedConnected = false
    view.deviceConnected = false
    view.isOnline = false
    view.connectionState = 'not_connected'
  }
  if (!Array.isArray(view.capabilities)) view.capabilities = []
  if (!Array.isArray(view.devices)) view.devices = []
  if (!Array.isArray(view.skills)) view.skills = []
  if (!Array.isArray(view.suggestedPlaybooks)) view.suggestedPlaybooks = []
  view.connection = stored ? {
    id: `local-connector-${view.id}`,
    authMethod: 'vault',
    status: 'active',
    providerAccountLabel: stored.accountLabel ?? null,
    scopes: [],
    createdAt: stored.connectedAt ?? stored.verifiedAt ?? now(),
    lastUsedAt: null,
  } : null
  return view
}

loadConnectorCredentials()

const MCP_FILE = path.join(DATA_DIR, 'mcp-servers.json')

function loadMcpServers() {
  try {
    const items = JSON.parse(fs.readFileSync(MCP_FILE, 'utf8'))
    if (!Array.isArray(items)) return
    for (const item of items) {
      if (!item || typeof item.id !== 'string') continue
      mcpServers.push(item)
      const match = /^mcp_(\d+)_/u.exec(item.id)
      if (match) mcpSeq = Math.max(mcpSeq, Number(match[1]))
    }
    for (const raw of mcpServers) {
      if (raw.runtimeState === 'available' && (!Array.isArray(raw.tools) || raw.tools.length === 0)) {
        void refreshMcpTools(raw).catch(() => {})
      }
    }
  } catch {}
}

function persistMcpServers() {
  try { fs.writeFileSync(MCP_FILE, JSON.stringify(mcpServers, null, 2)) } catch {}
}

loadMcpServers()

async function handleAuth(req, res, url) {
  const p = url.pathname
  if (req.method === 'OPTIONS') return send(res, 204, '', corsHeaders(req))
  const headers = corsHeaders(req)
  const raw = await readBody(req)
  let body = {}
  try { body = raw ? JSON.parse(raw) : {} } catch { body = { raw } }

  if (p === '/api/auth/sign-in/username') {
    if (req.method !== 'POST') {
      return send(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'Use POST for username sign-in' }, { ...headers, allow: 'POST' })
    }
    // HTTP payload contract: contracts/local-auth.schema.json.
    const validBody = body !== null && typeof body === 'object' && !Array.isArray(body) &&
      Object.keys(body).length === 2 && Object.hasOwn(body, 'username') && Object.hasOwn(body, 'password') &&
      typeof body.username === 'string' && typeof body.password === 'string' &&
      [...body.username].length >= 1 && [...body.username].length <= 128 && body.username.trim().length > 0 &&
      [...body.password].length >= 1 && [...body.password].length <= 4096
    if (!validBody) {
      return send(res, 400, { code: 'INVALID_ARGUMENT', message: 'Provide a username and password' }, headers)
    }
    if (!LOCAL_ACCOUNT || !LOCAL_PASSWORD) {
      return send(res, 503, { code: 'LOCAL_AUTH_NOT_CONFIGURED', message: 'Local account sign-in is not configured' }, headers)
    }
    const ip = requestIp(req)
    const attemptKey = loginAttemptKey(req)
    if (loginRateLimited(attemptKey)) {
      return send(res, 429, { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' }, headers)
    }
    const suppliedPassword = Buffer.from(body.password, 'utf8')
    const expectedPassword = Buffer.from(LOCAL_PASSWORD, 'utf8')
    const passwordOk = suppliedPassword.length === expectedPassword.length && crypto.timingSafeEqual(suppliedPassword, expectedPassword)
    if (body.username.trim() !== LOCAL_ACCOUNT || !passwordOk) {
      recordLoginFailure(attemptKey)
      return send(res, 401, { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' }, headers)
    }
    loginAttempts.delete(attemptKey)
    allowIp(ip)
    const sessionToken = issueSessionToken(true)
    return send(res, 200, { token: sessionToken, user: USER }, { ...headers, 'set-cookie': sessionCookie(sessionToken) })
  }
  if (p === '/api/auth/get-session') {
    if (!authSessionAllowed(req)) {
      return send(res, 401, { error: 'unauthorized', message: 'Login required' }, headers)
    }
    allowIp(requestIp(req))
    const existing = tokenFromRequest(req)
    const sessionToken = validSessionToken(existing) ? existing : issueSessionToken()
    return send(res, 200, {
      user: USER,
      session: {
        id: 'local-session', token: sessionToken, userId: USER.id,
        expiresAt: new Date(sessions.get(sessionToken)).toISOString(),
        createdAt: now(), updatedAt: now(), ipAddress: requestIp(req) || '127.0.0.1', userAgent: 'today-local',
      },
    }, { ...headers, 'set-cookie': sessionCookie(sessionToken) })
  }
  if (p === '/api/auth/token') {
    if (!authSessionAllowed(req)) {
      return send(res, 401, { error: 'unauthorized', message: 'Login required' }, headers)
    }
    allowIp(requestIp(req))
    return send(res, 200, { token: issueAccessToken(), expiresIn: 86400 }, headers)
  }
  if (p === '/api/auth/phone-number/send-otp') {
    return send(res, 200, { status: true, message: LOGIN_CODE ? 'Enter the configured login code' : 'OTP skipped (local backend)' }, headers)
  }
  if (p === '/api/auth/phone-number/verify' || p === '/api/auth/sign-in/phone-number') {
    const ip = requestIp(req)
    const attemptKey = loginAttemptKey(req)
    if (loginRateLimited(attemptKey)) {
      return send(res, 429, { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts' }, headers)
    }
    const normalizeAccount = (value) => String(value ?? '').replace(/\s+/gu, '').replace(/^\+?86(?=\D)/u, '')
    const account = normalizeAccount(body?.phoneNumber ?? body?.account ?? body?.identifier ?? '')
    const password = String(body?.code ?? body?.password ?? '')
    const accountOk = LOCAL_ACCOUNT && LOCAL_PASSWORD && account === normalizeAccount(LOCAL_ACCOUNT) && password === LOCAL_PASSWORD
    const codeOk = !LOCAL_AUTH_CONFIGURED && LOGIN_CODE && password === LOGIN_CODE
    if (!accountOk && !codeOk) {
      recordLoginFailure(attemptKey)
      return send(res, 400, { code: 'INVALID_OTP', message: 'Invalid account or password' }, headers)
    }
    loginAttempts.delete(attemptKey)
    allowIp(ip)
    const sessionToken = issueSessionToken(Boolean(accountOk))
    return send(res, 200, { token: sessionToken, user: USER }, {
      ...headers,
      'set-cookie': sessionCookie(sessionToken),
    })
  }
  if (p === '/api/auth/sign-out' || p === '/api/auth/sign-out/phone-number') {
    const token = tokenFromRequest(req)
    if (token && sessions.delete(token)) persistSessions()
    if (token && sessionAuthGenerations.delete(token)) {
      try { persistSessionAuthGenerations() } catch { throw new Error('Unable to persist session revocation') }
    }
    return send(res, 200, { success: true }, { ...headers, 'set-cookie': 'better-auth.session_token=; Path=/; Max-Age=0' })
  }
  if (p === '/api/auth/ok') return send(res, 200, { ok: true }, headers)
  if (p === '/api/auth/error') return send(res, 200, { error: null }, headers)
  return send(res, 404, { error: 'not_found', path: p }, headers)
}

async function handleApi(req, res, url) {
  const p = url.pathname
  if (req.method === 'OPTIONS') return send(res, 204, '', corsHeaders(req))
  const headers = corsHeaders(req)
  if (IP_ALLOWLIST && !isPublicIpPath(p) && !isIpAllowed(req)) {
    return send(res, 403, { success: false, code: 'auth.ip_not_allowed', message: 'IP not allowed' }, headers)
  }
  if (REQUIRE_AUTH && !isPublicApiPath(p) && !isAuthorized(req)) {
    return send(res, 401, { success: false, code: 'auth.unauthenticated', message: 'Unauthorized' }, headers)
  }
  const raw = await readBody(req)
  let body = {}
  try { body = raw ? JSON.parse(raw) : {} } catch { body = { raw } }

  if (req.method === 'PROPFIND' && p.startsWith('/memory')) {
    const content = seededProfile?.userFacts ?? ''
    const plain = content.replace(/[\n\r\t ]+/gu, ' ').replace(/[#*_>]/gu, ' ').replace(/ +/gu, ' ').trim().slice(0, 2000)
    const lastmod = new Date(seededProfile?.createdAt ?? Date.now()).toUTCString()
    const entry = (href, inner) => '<D:response><D:href>' + href + '</D:href><D:propstat><D:prop>' + inner + '</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>'
    const collection = (href, name) => entry(href, '<D:displayname>' + name + '</D:displayname><D:resourcetype><D:collection/></D:resourcetype><D:getlastmodified>' + lastmod + '</D:getlastmodified><T:canDelete>false</T:canDelete><T:canRename>false</T:canRename>')
    const file = (href, name, type, body) => entry(href, '<D:displayname>' + name + '</D:displayname><D:resourcetype/><D:getcontenttype>' + type + '</D:getcontenttype><D:getcontentlength>' + Buffer.byteLength(body) + '</D:getcontentlength><T:plainText>' + body.slice(0, 2000).replace(/[<>&]/gu, '') + '</T:plainText><D:getlastmodified>' + lastmod + '</D:getlastmodified><T:canDelete>false</T:canDelete><T:canRename>false</T:canRename>')
    const xml = '<?xml version="1.0" encoding="utf-8"?>' +
      '<D:multistatus xmlns:D="DAV:" xmlns:T="https://todayai.dev/ns/memory">' +
      collection('/memory/', 'memory') +
      collection('/memory/about-user/', 'about-user') +
      file('/memory/about-user/profile.md', 'profile.md', 'text/markdown', content) +
      '</D:multistatus>'
    return send(res, 207, xml, { ...headers, 'content-type': 'application/xml; charset=utf-8' })
  }
  if (req.method === 'GET' && p === '/memory/about-user/profile.md') {
    return send(res, 200, seededProfile?.userFacts ?? '', { ...headers, 'content-type': 'text/markdown; charset=utf-8' })
  }
  if (p === '/v1/recording-notes') {
    return send(res, 200, ok({ items: [], hasMore: false, paging: { nextCursor: null, hasMore: false } }), headers)
  }

  if (p === '/health-entry') {
    if (req.method === 'POST') {
      const form = new URLSearchParams(raw)
      const day = String(form.get('date') ?? '').slice(0, 10)
      const num = (key) => {
        const n = Number(form.get(key))
        return Number.isFinite(n) ? n : 0
      }
      const entry = {
        date: day || new Date().toISOString().slice(0, 10),
        sleepSeconds: Math.round(num('sleepHours') * 3600),
        restingHeartRate: num('restingHeartRate') || null,
        hrv: num('hrv') || null,
        steps: Math.round(num('steps')),
        activeEnergy: null,
      }
      const existing = Array.isArray(healthImport?.days) ? healthImport.days.filter((d) => d.date !== entry.date) : []
      healthImport = { importedAt: now(), source: 'manual-entry', days: [...existing, entry].sort((a, b) => a.date.localeCompare(b.date)).slice(-14) }
      try { fs.writeFileSync(path.join(DATA_DIR, 'health-import.json'), JSON.stringify(healthImport, null, 2)) } catch { /* ignore */ }
      return send(res, 200, `<!doctype html><meta charset="utf-8"><title>健康数据已保存</title><body style="font-family:system-ui;padding:40px"><h2>健康数据已保存</h2><p>${entry.date}：睡眠 ${(entry.sleepSeconds / 3600).toFixed(1)} 小时，静息心率 ${entry.restingHeartRate ?? '--'}，HRV ${entry.hrv ?? '--'}，步数 ${entry.steps}</p><p><a href="/health-entry">继续录入</a> · <a href="https://ai.xiaodaiyang.top/health">返回健康页</a></p>`, { ...headers, 'content-type': 'text/html; charset=utf-8' })
    }
    const today = new Date().toISOString().slice(0, 10)
    return send(res, 200, `<!doctype html><meta charset="utf-8"><title>手动录入健康数据</title><body style="font-family:system-ui;max-width:520px;margin:40px auto;padding:0 20px"><h2>手动录入健康数据</h2><p style="color:#666">没有穿戴设备时，可以在这里补录当天数据；保存后会立即出现在健康页。</p><form method="post" style="display:grid;gap:14px"><label>日期<input type="date" name="date" value="${today}" required style="display:block;width:100%;padding:8px"></label><label>睡眠（小时）<input type="number" step="0.1" min="0" max="24" name="sleepHours" placeholder="7.5" style="display:block;width:100%;padding:8px"></label><label>静息心率（次/分）<input type="number" min="0" max="250" name="restingHeartRate" placeholder="58" style="display:block;width:100%;padding:8px"></label><label>HRV（毫秒）<input type="number" min="0" max="500" name="hrv" placeholder="45" style="display:block;width:100%;padding:8px"></label><label>步数<input type="number" min="0" max="200000" name="steps" placeholder="8000" style="display:block;width:100%;padding:8px"></label><button type="submit" style="padding:10px 16px;border:0;border-radius:8px;background:#111;color:#fff;font-size:15px">保存</button></form></body>`, { ...headers, 'content-type': 'text/html; charset=utf-8' })
  }
  if (p === '/connector-status') {
    const id = String(url.searchParams.get('id') ?? '')
    const stored = connectorCredentials.get(id) ?? null
    return send(res, 200, { connected: Boolean(stored), accountLabel: stored?.accountLabel ?? null }, headers)
  }
  if (p === '/connector-connect') {
    const connectorId = String(url.searchParams.get('id') ?? '')
    const config = getVaultConfig(connectorId)
    const item = findCatalogConnector(connectorId)
    const esc = (value) => String(value ?? '').replace(/[&<>"']/gu, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
    if (!config || !item) {
      return send(res, 404, '<!doctype html><meta charset="utf-8"><title>不支持的连接器</title><body style="font-family:system-ui;padding:40px"><h2>不支持的连接器</h2><p>该连接器暂未提供本地凭据接入。</p>', { ...headers, 'content-type': 'text/html; charset=utf-8' })
    }
    const renderForm = (error = '') => {
      const fields = config.fields.map((field) => `<label style="display:grid;gap:6px;font-size:14px">${esc(field.label)}${field.required ? ' *' : ''}<input type="${field.type === 'secret' ? 'password' : 'text'}" name="${esc(field.key)}" placeholder="${esc(field.placeholder ?? '')}" ${field.required ? 'required' : ''} style="width:100%;padding:10px;border:1px solid #ddd;border-radius:8px;font-size:14px">${field.description ? `<small style="color:#666">${esc(field.description)}</small>` : ''}</label>`).join('')
      const links = (config.instructions ?? []).map((link) => `<li><a href="${esc(link.url)}" target="_blank" rel="noreferrer">${esc(link.label)}</a></li>`).join('')
      return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>连接 ${esc(config.name)}</title><body style="font-family:system-ui;max-width:560px;margin:40px auto;padding:0 20px;color:#111"><h2>连接 ${esc(config.name)}</h2><p style="color:#555">凭据只保存在你自己的 Today 后端，用于代表你调用 ${esc(config.name)} API，不会上传到第三方。</p>${links ? `<ul style="color:#555;font-size:14px">${links}</ul>` : ''}${error ? `<p style="padding:10px 12px;border-radius:8px;background:#fdecec;color:#b42318;font-size:14px">${esc(error)}</p>` : ''}<form method="post" style="display:grid;gap:16px">${fields}<button type="submit" style="padding:12px 16px;border:0;border-radius:10px;background:#111;color:#fff;font-size:15px">保存并连接</button></form><p style="margin-top:18px;color:#777;font-size:13px">保存后回到 Today 设置页即可看到已连接，随后可以在聊天里直接使用该连接器的工具。</p></body>`
    }
    if (req.method === 'POST') {
      const form = new URLSearchParams(raw)
      const values = {}
      for (const field of config.fields) values[field.key] = String(form.get(field.key) ?? '').trim()
      try {
        const result = await validateVaultCredentials(connectorId, values)
        const existing = connectorCredentials.get(connectorId)
        connectorCredentials.set(connectorId, {
          values,
          accountLabel: result?.accountLabel ?? null,
          connectedAt: existing?.connectedAt ?? now(),
          verifiedAt: now(),
          updatedAt: now(),
        })
        persistConnectorCredentials()
        return send(res, 200, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(config.name)} 已连接</title><body style="font-family:system-ui;max-width:560px;margin:40px auto;padding:0 20px"><h2>${esc(config.name)} 已连接</h2><p>账号：${esc(result?.accountLabel ?? '已验证')}</p><p style="color:#555">回到 Today 设置页，页面会自动刷新并显示已连接。之后可以直接在聊天里使用 ${esc(config.name)} 工具。</p><p><a href="/connector-connect?id=${encodeURIComponent(connectorId)}">重新填写凭据</a></p></body>`, { ...headers, 'content-type': 'text/html; charset=utf-8' })
      } catch (error) {
        return send(res, 400, renderForm(String(error?.message ?? error)), { ...headers, 'content-type': 'text/html; charset=utf-8' })
      }
    }
    return send(res, 200, renderForm(), { ...headers, 'content-type': 'text/html; charset=utf-8' })
  }
  if (p === '/bridge/wechat/official' && req.method === 'GET') {
    const token = process.env.WECHAT_OFFICIAL_TOKEN ?? ''
    if (!token) return send(res, 503, 'WECHAT_OFFICIAL_TOKEN not configured', headers)
    const timestamp = String(url.searchParams.get('timestamp') ?? '')
    const nonce = String(url.searchParams.get('nonce') ?? '')
    const signature = String(url.searchParams.get('signature') ?? '')
    const echo = String(url.searchParams.get('echostr') ?? '')
    if (wechatOfficialSignature(token, timestamp, nonce) !== signature) {
      console.warn('[wechat-official] signature mismatch', { timestamp, nonce })
      return send(res, 403, 'invalid signature', headers)
    }
    console.info('[wechat-official] server verification passed')
    wechatOfficial.verifiedAt = now()
    wechatOfficial.accountName = process.env.WECHAT_OFFICIAL_NAME ?? 'WeChat Official Account'
    persistWechatOfficial()
    return send(res, 200, echo, { ...headers, 'content-type': 'text/plain; charset=utf-8' })
  }
  if (p === '/bridge/wechat/official' && req.method === 'POST') {
    const token = process.env.WECHAT_OFFICIAL_TOKEN ?? ''
    if (!token) return send(res, 503, 'WECHAT_OFFICIAL_TOKEN not configured', headers)
    const timestamp = String(url.searchParams.get('timestamp') ?? '')
    const nonce = String(url.searchParams.get('nonce') ?? '')
    const encrypt = parseWechatXml(raw, 'Encrypt')
    let xml = raw
    let encrypted = false
    if (encrypt) {
      const msgSignature = String(url.searchParams.get('msg_signature') ?? '')
      if (!msgSignature || wechatMsgSignature(token, timestamp, nonce, encrypt) !== msgSignature) return send(res, 403, 'invalid msg_signature', headers)
      try {
        xml = decryptWechatMessage(encrypt)
        encrypted = true
      } catch (error) {
        return send(res, 400, `decrypt failed: ${String(error?.message ?? error)}`, headers)
      }
    } else {
      const signature = String(url.searchParams.get('signature') ?? '')
      if (wechatOfficialSignature(token, timestamp, nonce) !== signature) return send(res, 403, 'invalid signature', headers)
    }
    const msgType = parseWechatXml(xml, 'MsgType')
    const fromUser = parseWechatXml(xml, 'FromUserName')
    const toUser = parseWechatXml(xml, 'ToUserName')
    const content = parseWechatXml(xml, 'Content').trim()
    const replyAsXml = (text) => {
      const reply = wechatTextReply(fromUser, toUser, text)
      return encrypted ? wechatEncryptedReply(encryptWechatMessage(reply), timestamp, nonce) : reply
    }
    if (msgType !== 'text' || !fromUser || !content) return send(res, 200, 'success', { ...headers, 'content-type': 'text/plain; charset=utf-8' })
    const msgId = parseWechatXml(xml, 'MsgId')
    if (msgId) {
      if (wechatOfficialMessageIds.has(msgId)) return send(res, 200, 'success', { ...headers, 'content-type': 'text/plain; charset=utf-8' })
      wechatOfficialMessageIds.add(msgId)
      while (wechatOfficialMessageIds.size > 500) wechatOfficialMessageIds.delete(wechatOfficialMessageIds.values().next().value)
    }
    if (process.env.WECHAT_OFFICIAL_ASYNC === 'true' && process.env.WECHAT_OFFICIAL_APPID && process.env.WECHAT_OFFICIAL_SECRET) {
      setTimeout(() => {
        void answerWechatOfficialMessage(fromUser, content)
          .then((reply) => sendWechatOfficialText(fromUser, reply))
          .catch((error) => console.error('[wechat-official] reply failed', error?.message ?? error))
      }, 0)
      return send(res, 200, 'success', { ...headers, 'content-type': 'text/plain; charset=utf-8' })
    }
    try {
      const reply = await answerWechatOfficialMessage(fromUser, content)
      return send(res, 200, replyAsXml(reply), { ...headers, 'content-type': 'text/xml; charset=utf-8' })
    } catch (error) {
      return send(res, 200, replyAsXml(`小猪暂时出错了：${String(error?.message ?? error)}`), { ...headers, 'content-type': 'text/xml; charset=utf-8' })
    }
  }
  if (p === '/bridge/openclaw/poll' && req.method === 'GET') {
    if (!openclawAuthorized(req)) return send(res, 401, { success: false, code: 'openclaw.unauthorized' }, headers)
    const command = openclawState.command
    openclawState.command = null
    return send(res, 200, { success: true, command, connected: openclawConnected(), account: openclawState.account || '' }, headers)
  }
  if (p === '/bridge/openclaw/qr' && req.method === 'POST') {
    if (!openclawAuthorized(req)) return send(res, 401, { success: false, code: 'openclaw.unauthorized' }, headers)
    const qr = String(body?.qrDataUrl ?? '')
    if (!qr) return send(res, 400, { success: false, code: 'openclaw.empty_qr' }, headers)
    openclawState.qr = qr
    openclawState.qrAt = Date.now()
    openclawState.connected = false
    if (openclawQrWaiter) openclawQrWaiter(qr)
    return send(res, 200, { success: true }, headers)
  }
  if (p === '/bridge/openclaw/status' && req.method === 'POST') {
    if (!openclawAuthorized(req)) return send(res, 401, { success: false, code: 'openclaw.unauthorized' }, headers)
    openclawState.connected = Boolean(body?.connected)
    openclawState.account = String(body?.account ?? '').slice(0, 120)
    openclawState.lastSeen = Date.now()
    return send(res, 200, { success: true, connected: openclawState.connected }, headers)
  }
  if (p === '/wechat-bridge') {
    const connected = wechatBridgeConnected()
    const state = connected ? '已连接' : '等待桥接器注册'
    return send(res, 200, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>微信消息桥</title><body style="font-family:system-ui;max-width:640px;margin:40px auto;padding:0 20px;color:#111"><h2>微信消息桥</h2><p>状态：<strong>${state}</strong></p><p style="color:#555">Today 重构版本身不含微信协议实现。需要在本机运行一个微信桥接器，由它把微信消息转发到下面的 webhook，并把回复发回微信。</p><ol style="color:#555;line-height:1.9"><li>启动桥接器（例如 Wechaty / WeChatFerry；微信 4.x 需要支持 4.x 的适配器）</li><li>桥接器调用 <code>POST /bridge/wechat/register</code> 取得 token</li><li>收到微信消息后调用 <code>POST /bridge/wechat/inbound</code>，把返回的 <code>reply</code> 发回微信</li><li>定时调用 <code>POST /bridge/wechat/heartbeat</code> 保持在线</li></ol><p style="color:#999;font-size:13px">当前桥接器：${connected ? (wechatBridge.name || '未命名') : '无'}${connected ? `，最后心跳 ${new Date(wechatBridge.lastSeen).toLocaleString()}` : ''}</p><p><a href="/wechat-bridge">刷新</a></p></body>`, { ...headers, 'content-type': 'text/html; charset=utf-8' })
  }
  if (p === '/bridge/wechat/register' && req.method === 'POST') {
    const expected = process.env.WECHAT_BRIDGE_SECRET ?? ''
    const supplied = String(body?.secret ?? req.headers['x-bridge-secret'] ?? '')
    if (expected && supplied !== expected) return send(res, 401, { success: false, code: 'bridge.unauthorized', message: 'Invalid bridge secret' }, headers)
    const token = crypto.randomBytes(24).toString('hex')
    wechatBridge = {
      token,
      name: String(body?.name ?? 'WeChat Bridge').slice(0, 80),
      lastSeen: Date.now(),
      connectedAt: now(),
      callbackUrl: String(body?.callbackUrl ?? ''),
    }
    persistWechatBridge()
    const proto = String(req.headers['x-forwarded-proto'] ?? (req.socket.encrypted ? 'https' : 'http')).split(',')[0]
    const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '127.0.0.1:8787').split(',')[0]
    const base = process.env.PUBLIC_BASE_URL ?? `${proto}://${host}`
    return send(res, 200, {
      success: true,
      status: 'connected',
      token,
      inboundUrl: `${base}/bridge/wechat/inbound`,
      heartbeatUrl: `${base}/bridge/wechat/heartbeat`,
      statusUrl: `${base}/bridge/wechat/status`,
    }, headers)
  }
  if (p === '/bridge/wechat/inbound' && req.method === 'POST') {
    const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/iu, '') || String(req.headers['x-bridge-token'] ?? '')
    if (!wechatBridge.token || token !== wechatBridge.token) return send(res, 401, { success: false, code: 'bridge.unauthorized', message: 'Invalid bridge token' }, headers)
    wechatBridge.lastSeen = Date.now()
    persistWechatBridge()
    const text = String(body?.text ?? '').trim()
    if (!text) return send(res, 400, { success: false, code: 'bridge.empty_message', message: 'text is required' }, headers)
    const sender = String(body?.from ?? body?.sender ?? 'unknown')
    const conversationId = `wechat:${String(body?.roomId ?? sender)}`
    ensureConversation(conversationId)
    addMessage(conversationId, 'user', text, { originChannel: 'wechat', sender })
    try {
      const history = store.messages
        .filter((message) => message.conversationId === conversationId && message.text)
        .slice(-12)
        .map((message) => ({ role: message.role, content: message.text }))
      const reply = (await runChatWithMcpTools(history)).slice(0, 4000)
      const assistant = addMessage(conversationId, 'assistant', reply, { originChannel: 'wechat' })
      return send(res, 200, { success: true, reply, messageId: assistant.id, conversationId }, headers)
    } catch (error) {
      return send(res, 500, { success: false, code: 'bridge.agent_failed', message: String(error?.message ?? error) }, headers)
    }
  }
  if (p === '/bridge/wechat/heartbeat' && req.method === 'POST') {
    const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/iu, '') || String(req.headers['x-bridge-token'] ?? '')
    if (!wechatBridge.token || token !== wechatBridge.token) return send(res, 401, { success: false, code: 'bridge.unauthorized', message: 'Invalid bridge token' }, headers)
    wechatBridge.lastSeen = Date.now()
    persistWechatBridge()
    return send(res, 200, { success: true, connected: true, lastSeen: wechatBridge.lastSeen }, headers)
  }
  if (p === '/bridge/wechat/status') {
    return send(res, 200, {
      connected: wechatConnected(),
      bridgeConnected: wechatBridgeConnected(),
      name: wechatBridge.name,
      lastSeen: wechatBridge.lastSeen || null,
      connectedAt: wechatBridge.connectedAt || null,
      official: {
        configured: wechatOfficialConfigured(),
        verifiedAt: wechatOfficial.verifiedAt || null,
        lastMessageAt: wechatOfficial.lastMessageAt || null,
        accountName: wechatOfficial.accountName || null,
      },
    }, headers)
  }
  if (p === '/bridge/wechat' && req.method === 'DELETE') {
    const token = String(req.headers.authorization ?? '').replace(/^Bearer\s+/iu, '') || String(req.headers['x-bridge-token'] ?? '')
    if (wechatBridge.token && token !== wechatBridge.token) return send(res, 401, { success: false, code: 'bridge.unauthorized', message: 'Invalid bridge token' }, headers)
    wechatBridge = { token: '', name: '', lastSeen: 0, connectedAt: '', callbackUrl: '' }
    persistWechatBridge()
    return send(res, 200, { success: true, connected: false }, headers)
  }
  if (p === '/health') return send(res, 200, { ok: true }, headers)

  if (/^\/MP_verify_[A-Za-z0-9]+\.txt$/u.test(p)) {
    const file = path.join(ROOT, 'verify', path.basename(p))
    if (!fs.existsSync(file)) return send(res, 404, 'not found', headers)
    return send(res, 200, fs.readFileSync(file, 'utf8'), { ...headers, 'content-type': 'text/plain; charset=utf-8' })
  }
  if (p.startsWith('/assets/')) return serveAsset(req, res, url, headers)
  if (p === '/__disabled_posthog' || p.startsWith('/__disabled_posthog/')) return send(res, 200, { ok: true }, headers)

  if (p === '/v1/llm/models') {
    return send(res, 200, { models: [{ modelId: DEEPSEEK_MODEL }, { modelId: 'deepseek-reasoner' }] }, headers)
  }
  if (p === '/v1/client/logs' || p === '/v1/logs') return send(res, 200, ok({ accepted: true }), headers)
  if (p === '/v1/client/upgrade') return send(res, 200, ok({ upgrade: null }), headers)
  if (p === '/v1/feature-flags') return send(res, 200, ok(REAL_FEATURE_FLAGS), headers)
  if (p === '/v1/config') return send(res, 200, ok({ features: {}, limits: {} }), headers)
  if (p === '/v1/users/me') {
    if (req.method === 'PATCH' || req.method === 'PUT') {
      const name = body?.preferredName ?? body?.name ?? body?.profile?.preferredName
      if (typeof name === 'string' && name.trim()) profileState.preferredName = name.trim()
      const avatar = body?.avatarUrl ?? body?.profile?.avatarUrl
      if (typeof avatar === 'string' && avatar.trim()) profileState.avatarUrl = avatar.trim()
      persistProfileState()
      return send(res, 200, {
        id: USER.id,
        preferredName: profileState.preferredName ?? seededProfile?.preferredName ?? USER.name,
        avatarUrl: mapAssetUrl(profileState.avatarUrl ?? seededProfile?.avatarUrl ?? ''),
      }, headers)
    }
    const baseMe = REAL_USERS_ME ?? seededMe
    if (baseMe) {
      const me = JSON.parse(JSON.stringify(baseMe))
      if (profileState.preferredName) {
        me.preferredName = profileState.preferredName
        me.name = profileState.preferredName
        if (me.profile) me.profile.preferredName = profileState.preferredName
      }
      if (me.profile) me.profile.avatarUrl = mapAssetUrl(profileState.avatarUrl ?? me.profile.avatarUrl)
      me.avatarUrl = mapAssetUrl(profileState.avatarUrl ?? me.avatarUrl)
      if (me.defaultAgent) {
        me.defaultAgent.agentAvatarUrl = mapAssetUrl(me.defaultAgent.agentAvatarUrl)
        me.defaultAgent.userFacts = me.defaultAgent.userFacts ?? seededProfile?.userFacts ?? ''
      }
      if (me.account && me.account.email == null) me.account.email = ''
      return send(res, 200, me, headers)
    }
    const createdAt = seededProfile?.createdAt ?? USER.createdAt
    const preferredName = profileState.preferredName ?? seededProfile?.preferredName ?? USER.name
    const avatarUrl = mapAssetUrl(profileState.avatarUrl ?? seededProfile?.avatarUrl ?? '')
    return send(res, 200, {
      id: USER.id,
      profile: { id: USER.id, preferredName, avatarUrl, occupation: seededProfile?.occupation ?? '', gender: seededProfile?.gender ?? '', createdAt, updatedAt: USER.updatedAt },
      onboarding: { finished: true },
      defaultAgent: {
        agentName: seededProfile?.agentName ?? '小猪',
        aboutMe: seededProfile?.aboutMe ?? '',
        agentCharacter: seededProfile?.agentCharacter ?? 'warm',
        userFacts: seededProfile?.userFacts ?? '',
        agentAvatarUrl: mapAssetUrl(seededProfile?.agentAvatarUrl ?? ''),
        agentAvatarStatus: seededProfile?.agentAvatarUrl ? 'ready' : 'none',
      },
      pricingStatus: { plan: 'free', needsPlanSelection: false, subscriptionState: 'none' },
      preferredName, avatarUrl, occupation: seededProfile?.occupation ?? '', gender: seededProfile?.gender ?? '',
      createdAt, updatedAt: USER.updatedAt,
      account: { email: USER.email, identifier: USER.id, role: 'user', createdAt, membershipSlug: 'free' },
    }, headers)
  }
  if (p === '/v1/users/me/protocol-capabilities') {
    return send(res, 200, {
      success: true, code: 'common.ok', message: 'ok',
      data: {
        architecture: 'canonical',
        messageCapabilities: {
          messageProtocolVersion: 'canonical-v1',
          authSubject: USER.id,
          mainConversationId: USER.id,
          supportsTypedBody: true,
          supportsSequencePull: false,
          supportsLongPoll: false,
          longPollWaitMaxMs: 1000,
          supportsAtomicCardContinuation: true,
        },
        fileCapabilities: { linkProtocolVersion: 'file-links-v1', supportedLinkTypes: ['public_share'] },
      },
    }, headers)
  }
  if (p === '/v1/agent-indicator') return send(res, 200, { status: 'idle', tasks: [], phoneCall: null, ts: now() }, headers)
  if (p === '/v1/agents/default/avatar-generation/status') return send(res, 200, ok({ status: 'none' }), headers)
  if (p === '/v1/pricing/status') {
    return send(res, 200, ok({ status: REAL_PRICING_STATUS }), headers)
  }
  if (p === '/v1/pricing/notices') return send(res, 200, ok({ items: [] }), headers)
  if (p === '/v1/pricing/live-celebrations') return send(res, 200, ok({ items: [] }), headers)
  if (p === '/v1/object-feedbacks/config') return send(res, 200, ok({ enabled: false }), headers)
  if (p === '/v1/user-indicators') return send(res, 200, ok({ items: {} }), headers)
  if (p === '/v1/connector-tools') {
    const items = []
    for (const [connectorId, record] of connectorCredentials) {
      const config = getVaultConfig(connectorId)
      if (!config) continue
      items.push({
        connectorId,
        name: config.name,
        account: record.accountLabel ?? null,
        tools: connectorToolsFor(connectorId).map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.parameters })),
      })
    }
    return send(res, 200, ok({ items }), headers)
  }
  if (p === '/v1/connector-tools/execute' && req.method === 'POST') {
    const connectorId = String(body?.connectorId ?? '')
    const toolName = String(body?.tool ?? body?.toolName ?? '')
    const args = body?.arguments && typeof body.arguments === 'object' ? body.arguments : (body?.args ?? {})
    const record = connectorCredentials.get(connectorId)
    if (!record) return send(res, 404, { success: false, code: 'connector.not_connected', message: '连接器未连接或没有本地凭据' }, headers)
    try {
      const result = await executeConnectorTool(connectorId, toolName, record.values, args)
      return send(res, 200, ok({ connectorId, tool: toolName, result }), headers)
    } catch (error) {
      return send(res, 400, { success: false, code: 'connector.tool_failed', message: String(error?.message ?? error) }, headers)
    }
  }
  if (p === '/v1/integrations/clawbot/messages' && req.method === 'POST') {
    const userText = String(body?.userText ?? body?.user ?? '').trim()
    const assistantText = String(body?.assistantText ?? body?.assistant ?? '').trim()
    const peer = String(body?.peer ?? 'clawbot')
    if (!userText && !assistantText) return send(res, 400, { success: false, code: 'common.invalid_request', message: 'userText/assistantText required' }, headers)
    const conversationId = USER.id
    ensureConversation(conversationId)
    const created = []
    if (userText) created.push(addMessage(conversationId, 'user', userText, { originChannel: 'wechat-clawbot', peer }))
    if (assistantText) created.push(addMessage(conversationId, 'assistant', assistantText, { originChannel: 'wechat-clawbot', peer }))
    persistClawbotMessages()
    for (const message of created) {
      broadcastEvent('chat.message_ready.v2', { messageProtocolVersion: 'canonical-v1', conversationId, message, needPull: false })
    }
    return send(res, 200, ok({ conversationId, messages: created }), headers)
  }
  if (p.startsWith('/v1/connectors/custom_mcp')) {
    const connectorId = decodeURIComponent(p.slice('/v1/connectors/'.length))
    const serverId = connectorId.startsWith('custom_mcp:') ? connectorId.slice('custom_mcp:'.length) : ''
    const raw = mcpServers.find((item) => item.id === serverId)
    if (!raw) return send(res, 404, { success: false, code: 'connector.not_found', message: 'Connector not found' }, headers)
    return send(res, 200, ok({
      id: `custom_mcp:${raw.id}`,
      connectorId: raw.connectorId,
      name: raw.name,
      description: raw.description || '',
      icon: raw.icon ?? null,
      object: 'connector',
      source: 'custom_mcp',
      serverId: raw.id,
      platforms: ['cloud'],
      endpoint: raw.endpoint,
      authMode: raw.authMode,
      authState: raw.authState,
      runtimeState: raw.runtimeState,
      configRevision: raw.configRevision,
      selectionRevision: raw.selectionRevision,
      headerProfile: null,
      lifecycle: 'active',
      activeSnapshotId: null,
      latestSnapshotId: null,
      enabledToolCount: Array.isArray(raw.tools) ? raw.tools.length : 0,
      lastErrorCode: raw.lastErrorCode ?? null,
      updatedAt: raw.updatedAt,
      allowedActions: ['disconnect'],
    }), headers)
  }
  if (p.startsWith('/v1/connectors/')) {
    const rest = p.slice('/v1/connectors/'.length)
    const [idPart, ...subParts] = rest.split('/')
    const connectorId = decodeURIComponent(idPart ?? '')
    const sub = subParts.join('/')
    const item = findCatalogConnector(connectorId)
    if (!item) return send(res, 404, { success: false, code: 'resource.not_found', message: '连接器不存在' }, headers)
    if (!sub) return send(res, 200, ok(connectorViewFromCatalog(item)), headers)
    if (sub === 'authorization-notice') return send(res, 200, ok({ notice: null }), headers)
    if (sub === 'credential-form' && req.method === 'GET') {
      const form = buildVaultForm(connectorId)
      if (!form) return send(res, 404, { success: false, code: 'connectors.manual_credentials_unsupported', message: '本地版暂不支持该连接器的凭据连接，请使用自定义 MCP。' }, headers)
      return send(res, 200, ok({ connectorId, authMethod: 'vault', form, credentialStatus: connectorCredentialStatus(connectorId) }), headers)
    }
    if ((sub === 'credentials' || sub === 'credentials/verify') && req.method === 'GET') {
      return send(res, 200, ok(connectorCredentialStatus(connectorId)), headers)
    }
    if ((sub === 'credentials' || sub === 'credentials/verify' || sub === 'accounts') && (req.method === 'POST' || req.method === 'PUT')) {
      const form = buildVaultForm(connectorId)
      if (!form) return send(res, 404, { success: false, code: 'connectors.manual_credentials_unsupported', message: '本地版暂不支持该连接器的凭据连接，请使用自定义 MCP。' }, headers)
      const rawValues = body?.values && typeof body.values === 'object' ? body.values : body
      const values = {}
      for (const field of form.fields) values[field.key] = String(rawValues?.[field.key] ?? '').trim()
      try {
        const result = await validateVaultCredentials(connectorId, values)
        const existing = connectorCredentials.get(connectorId)
        const record = {
          values,
          accountLabel: result?.accountLabel ?? null,
          connectedAt: existing?.connectedAt ?? now(),
          verifiedAt: now(),
          updatedAt: now(),
        }
        connectorCredentials.set(connectorId, record)
        persistConnectorCredentials()
        const status = connectorCredentialStatus(connectorId)
        return send(res, 200, ok({ connectionId: `local-connector-${connectorId}`, credentialStatus: status, affectedConnectorIds: [connectorId], status }), headers)
      } catch (error) {
        return send(res, 400, { success: false, code: 'connectors.credential_invalid', message: String(error?.message ?? error) }, headers)
      }
    }
    if ((sub === 'credentials' || sub === 'connection' || sub.startsWith('accounts/')) && req.method === 'DELETE') {
      connectorCredentials.delete(connectorId)
      persistConnectorCredentials()
      return send(res, 200, ok({ success: true, deleted: true, credentialStatus: connectorCredentialStatus(connectorId) }), headers)
    }
    if (sub === 'accounts' && req.method === 'GET') {
      const status = connectorCredentialStatus(connectorId)
      return send(res, 200, ok({ items: status.connected ? [{ connectionId: `local-connector-${connectorId}`, status: 'active' }] : [], paging: { hasMore: false, nextCursor: null } }), headers)
    }
    if (sub === 'connection' && req.method === 'GET') {
      const detail = connectorViewFromCatalog(item)
      return send(res, 200, ok({ connection: detail.connection }), headers)
    }
    if (sub === 'oauth/start') {
      return send(res, 400, { success: false, code: 'connectors.oauth_not_configured', message: '本地版未配置该 OAuth 应用，无法完成官方授权；可以改用自定义 MCP 接入。' }, headers)
    }
    if (sub === 'oauth/status') {
      return send(res, 404, { success: false, code: 'connectors.oauth_session_not_found', message: 'OAuth session not found' }, headers)
    }
    if (sub === 'device-connect-event') {
      return send(res, 400, { success: false, code: 'connectors.device_connect_unsupported', message: '本地版不支持设备连接事件。' }, headers)
    }
    return send(res, 404, { success: false, code: 'resource.not_found', message: 'Unknown connector route' }, headers)
  }
  if (p === '/v1/connectors') {
    const items = (REAL_CONNECTORS_VIEW.items ?? []).map(connectorViewFromCatalog)
    return send(res, 200, ok({ items, paging: { hasMore: false, nextCursor: null } }), headers)
  }
  if (p === '/v2/connectors/view') {
    const view = mapAssetsDeep(JSON.parse(JSON.stringify(REAL_CONNECTORS_VIEW)))
    for (const item of view.items ?? []) {
      if (item?.source !== 'official') continue
      const detail = connectorViewFromCatalog(item)
      item.authMethod = detail.authMethod
      item.connectable = detail.connectable
      item.comingSoon = detail.comingSoon
      item.connected = detail.connected
      item.oauthConnected = false
      item.managedConnected = false
      item.isOnline = detail.isOnline
      item.connectionState = detail.connectionState
      item.connection = detail.connection
      item.capabilities = detail.capabilities
      item.devices = detail.devices
      item.skills = detail.skills
      item.suggestedPlaybooks = detail.suggestedPlaybooks
    }
    return send(res, 200, ok(view), headers)
  }
  if (p === '/v1/model-services/catalog') return send(res, 200, ok(mapAssetsDeep(MODEL_CATALOG)), headers)
  if (p === '/v1/model-services/selection') {
    if (req.method === 'PUT' || req.method === 'POST') {
      const optionId = String(body?.optionId ?? '')
      if (optionId) {
        selectedModelOption = optionId
        modelSelection = body?.providerId
          ? { type: 'custom', optionId }
          : { type: 'official', optionId }
      }
    }
    return send(res, 200, ok({ selection: modelSelection, config: null }), headers)
  }
  if (p === '/v1/mcp-servers/probe') {
    const endpoint = resolveMcpEndpoint(body)
    if (!endpoint) return send(res, 400, { success: false, code: 'mcp.invalid_endpoint', message: '请输入有效的 MCP 链接。' }, headers)
    try {
      const probe = await probeMcpEndpoint(endpoint)
      const suggestedName = probe.serverName || safeHostname(endpoint)
      const authRequired = probe.authRequired
      return send(res, 200, ok({
        setupVersion: 1,
        transport: 'streamable-http',
        connectFlow: 'custom',
        probeStatus: 'completed',
        discoveryStatus: authRequired ? 'authRequired' : 'anonymousVerified',
        recommendedAuthMode: authRequired ? 'manual' : 'none',
        suggestedName,
        auth: { mode: authRequired ? 'manual' : 'none' },
        createInput: { name: suggestedName, endpoint, connection: { flow: 'custom' } },
        requirements: [],
        nextAction: { type: 'editConfiguration' },
      }), headers)
    } catch (error) {
      return send(res, 400, { success: false, code: 'mcp.probe_failed', message: `无法连接 MCP：${error?.message ?? error}` }, headers)
    }
  }
  if (p === '/v1/mcp-servers') {
    if (req.method === 'POST') {
      const endpoint = resolveMcpEndpoint(body)
      if (!endpoint) return send(res, 400, { success: false, code: 'mcp.invalid_endpoint', message: '请输入有效的 MCP 链接。' }, headers)
      const raw = createMcpServer({
        name: String(body?.name ?? '').trim() || safeHostname(endpoint),
        endpoint,
        authMode: ['auto', 'none', 'manual', 'oauth'].includes(body?.authMode) ? body.authMode : 'none',
        icon: body?.icon ?? null,
        description: String(body?.description ?? ''),
      })
      mcpServers.push(raw)
      persistMcpServers()
      return send(res, 200, ok({ server: mcpServerView(raw) }), headers)
    }
    return send(res, 200, ok({ items: mcpServers.map(mcpServerView), paging: { nextCursor: null, hasMore: false } }), headers)
  }
  if (p.startsWith('/v1/mcp-servers/')) {
    const rest = p.slice('/v1/mcp-servers/'.length)
    const parts = rest.split('/')
    const id = decodeURIComponent(parts[0] ?? '')
    const sub = parts.slice(1).join('/')
    const idx = mcpServers.findIndex((x) => x.id === id)
    if (idx < 0) return send(res, 404, { success: false, code: 'mcp.not_found', message: 'MCP server not found' }, headers)
    const raw = mcpServers[idx]
    if (sub === 'operations' || sub.startsWith('operations/')) {
      const opId = decodeURIComponent(sub.slice('operations/'.length))
      const operation = mcpOperations.get(opId)
      if (!operation) return send(res, 404, { success: false, code: 'mcp.operation_not_found', message: 'Operation not found' }, headers)
      return send(res, 200, ok({ operation }), headers)
    }
    if (sub === 'probe' && req.method === 'POST') {
      const operation = issueMcpOperation(raw.id, 'completed')
      return send(res, 200, ok({ operationId: operation.id }), headers)
    }
    if (sub === 'inventory/refresh' && req.method === 'POST') {
      try { await refreshMcpTools(raw) } catch {}
      const operation = issueMcpOperation(raw.id, 'completed')
      return send(res, 200, ok({ operationId: operation.id }), headers)
    }
    if (sub === 'auth') {
      return send(res, 200, ok({
        authState: raw.authState,
        credentialConfigured: raw.credentialConfigured,
        availableModes: ['none', 'manual'],
        issuerOptions: [],
        scopes: [],
        discoveryOperationId: null,
      }), headers)
    }
    if (sub === 'credentials' && req.method === 'POST') {
      const credential = body?.credential ?? body
      if (credential && typeof credential === 'object' && (credential.kind || credential.secret || credential.headers)) {
        mcpCredentials.set(raw.id, credential)
        persistMcpCredentials()
      }
      raw.credentialConfigured = true
      raw.authMode = 'manual'
      raw.authState = 'ready'
      raw.runtimeState = 'available'
      raw.updatedAt = now()
      raw.configRevision += 1
      try { await refreshMcpTools(raw) } catch {}
      const operation = issueMcpOperation(raw.id, 'completed')
      return send(res, 200, ok({ operationId: operation.id }), headers)
    }
    if (sub === 'oauth/start' && req.method === 'POST') {
      return send(res, 400, { success: false, code: 'mcp.oauth_unsupported', message: 'OAuth 认证暂未支持，请改用 Bearer token 或 API key。' }, headers)
    }
    if (sub === 'icon') {
      return send(res, 404, { success: false, code: 'mcp.icon_not_found', message: 'No icon' }, headers)
    }
    if (sub) return send(res, 404, { success: false, code: 'mcp.unknown_route', message: 'Unknown MCP route' }, headers)
    if (req.method === 'DELETE') {
      mcpServers.splice(idx, 1)
      mcpCredentials.delete(id)
      persistMcpCredentials()
      persistMcpServers()
      return send(res, 200, ok({ deleted: true, revocationState: 'revoked' }), headers)
    }
    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (body?.name != null) raw.name = String(body.name).trim() || raw.name
      if (body?.endpoint != null) raw.endpoint = String(body.endpoint)
      if (['auto', 'none', 'manual', 'oauth'].includes(body?.authMode)) raw.authMode = body.authMode
      if (body?.icon !== undefined) raw.icon = body.icon
      if (body?.description != null) raw.description = String(body.description)
      raw.updatedAt = now()
      raw.configRevision += 1
      raw.selectionRevision += 1
      persistMcpServers()
      return send(res, 200, ok({ server: mcpServerView(raw) }), headers)
    }
    return send(res, 200, ok({ server: mcpServerView(raw) }), headers)
  }
  if (p === '/v1/skills') {
    const items = SKILLS.map((s) => ({ ...s, enabled: skillEnabled.get(s.name) ?? s.enabled }))
    return send(res, 200, { object: 'list', data: items, nextCursor: '', hasMore: false }, headers)
  }
  if (p === '/v1/guides') return send(res, 200, { object: 'list', data: mapAssetsDeep(REAL_GUIDES.data) }, headers)
  if (p === '/v1/health/overview') {
    const imported = healthImport ? buildHealthFromImport() : null
    return send(res, 200, ok(imported?.overview ?? (HEALTH_DEMO ? REAL_HEALTH_DEMO_OVERVIEW : REAL_HEALTH_OVERVIEW)), headers)
  }
  if (p === '/v1/health/connectors') {
    return send(res, 200, ok({ items: [], paging: { hasMore: false, nextCursor: null } }), headers)
  }
  if (p === '/v1/health/metric-groups') {
    return send(res, 200, ok(HEALTH_DEMO ? { ...HEALTH_DEMO_GROUPS, selectedGroup: url.searchParams.get('group') || 'sleep' } : { selectedGroup: 'sleep', items: [] }), headers)
  }
  if (p === '/v1/health/metrics') {
    const imported = healthImport ? buildHealthFromImport() : null
    return send(res, 200, ok({ items: imported?.metrics ?? (HEALTH_DEMO ? HEALTH_DEMO_METRICS : []), paging: { hasMore: false, nextCursor: null } }), headers)
  }
  if (p === '/v1/health/html-reports' || p === '/v1/health/metric-providers') {
    return send(res, 200, ok({ items: [], paging: { hasMore: false, nextCursor: null } }), headers)
  }
  if (p === '/v1/health/notes') {
    return send(res, 200, ok(REAL_HEALTH_NOTES), headers)
  }
  if (p === '/v1/diaries') {
    if (req.method !== 'GET') return send(res, 200, ok({}), headers)
    return send(res, 200, { data: [], nextCursor: '', hasMore: false }, headers)
  }
  if (p === '/v1/day-in-progress/days') {
    return send(res, 200, ok({ items: [], paging: { nextCursor: null, hasMore: false }, syncCursor: 'sync-cursor-local-v1' }), headers)
  }
  if (p === '/v1/phone/calls') {
    return send(res, 200, ok({ items: [], paging: { nextCursor: null, hasMore: false } }), headers)
  }
  if (p === '/v1/ongoings' || p === '/v1/ongoing-recommendations') {
    return send(res, 200, ok({ items: [], paging: { nextCursor: null, hasMore: false } }), headers)
  }
  if (p.startsWith('/v1/ongoings/')) {
    return send(res, 404, { error: 'ongoing_not_found' }, headers)
  }
  if (p === '/v1/tasks/new') {
    return send(res, 200, {
      object: 'task',
      id: 'new',
      name: '新任务',
      description: '',
      status: 'pending',
      taskType: 'background',
      threadId: 'local-task-thread',
      labels: [],
      outputFiles: [],
      createdAt: now(),
      startedAt: null,
      completedAt: null,
      hasUnseenResult: false,
      unseenResultAt: null,
      conversationId: USER.id,
    }, headers)
  }
  if (p === '/v1/tasks/view') {
    return send(res, 200, {
      groupBy: ['status'],
      groups: [
        { key: { status: 'active' }, count: 0, data: [], nextCursor: null, hasMore: false },
        { key: { status: 'inactive' }, count: 0, data: [], nextCursor: null, hasMore: false },
      ],
    }, headers)
  }
  if (p === '/v1/tasks/summary') {
    return send(res, 200, ok({ total: 0, active: 0, completed: 0, failed: 0, byDay: [] }), headers)
  }
  if (p === '/v1/tasks/heatmap') {
    return send(res, 200, ok({ days: [], total: 0 }), headers)
  }
  if (p === '/v1/tasks/recommendations') {
    return send(res, 200, ok({ items: REAL_AUTOMATION_TEMPLATES }), headers)
  }
  if (p === '/v1/file-links') {
    if (req.method === 'DELETE') return send(res, 200, ok({ revoked: true }), headers)
    return send(res, 200, ok({ items: [], paging: { nextCursor: null, hasMore: false } }), headers)
  }
  if (p.startsWith('/v1/file-links/')) {
    if (req.method === 'DELETE') return send(res, 200, ok({ revoked: true }), headers)
    return send(res, 404, { error: 'file_link_not_found' }, headers)
  }
  if (p.startsWith('/v1/skills/')) {
    const name = decodeURIComponent(p.slice('/v1/skills/'.length))
    const skill = SKILLS.find((s) => s.name === name)
    if (!skill) return send(res, 404, { error: 'skill_not_found', name }, headers)
    if (req.method === 'GET') {
      return send(res, 200, {
        ...skill, enabled: skillEnabled.get(name) ?? skill.enabled,
        content: SKILL_CONTENT[name] ?? `# ${skill.name}\n\n${skill.description}`,
      }, headers)
    }
    if (req.method === 'PATCH') {
      if (typeof body?.enabled === 'boolean') skillEnabled.set(name, body.enabled)
      return send(res, 200, { ...skill, enabled: skillEnabled.get(name) ?? skill.enabled }, headers)
    }
    if (req.method === 'DELETE') {
      skillEnabled.set(name, false)
      return send(res, 200, { success: true }, headers)
    }
  }
  if (p === '/v1/channels') {
    const view = mapAssetsDeep(JSON.parse(JSON.stringify(CHANNELS)))
    const bridgeOnline = wechatConnected()
    for (const channel of view.data ?? []) {
      const online = channel.type === 'wechat' && bridgeOnline
      channel.status = online ? 'connected' : 'disconnected'
      channel.isDefault = online
      channel.connectedAt = online
        ? (openclawConnected()
            ? new Date(openclawState.lastSeen).toISOString()
            : (wechatBridgeConnected()
                ? new Date(wechatBridge.connectedAt || wechatBridge.lastSeen).toISOString()
                : (wechatOfficial.verifiedAt || now())))
        : ''
      channel.details = online
        ? (openclawConnected()
            ? { wxId: openclawState.account || 'ClawBot', transport: 'openclaw-weixin' }
            : { wxId: wechatBridge.name || 'WeChat Bridge', transport: 'local-bridge' })
        : {}
    }
    return send(res, 200, view, headers)
  }
  if (p === '/v1/channels/wechat/status') {
    const online = wechatConnected()
    return send(res, 200, {
      connected: online,
      status: online ? 'connected' : 'disconnected',
      bridge: openclawConnected() ? (openclawState.account || 'ClawBot') : (wechatBridgeConnected() ? (wechatBridge.name || 'WeChat Bridge') : (wechatOfficialConnected() ? 'Official Account' : null)),
    }, headers)
  }
  if (p === '/v1/channels/telegram/status') {
    return send(res, 200, { connected: false, status: 'disconnected' }, headers)
  }
  if (p === '/v1/channels/wechat/connect') {
    if (OPENCLAW_BRIDGE_SECRET) {
      if (openclawConnected()) {
        return send(res, 200, { success: true, provider: 'wechat', status: 'connected', pollIntervalMs: 1500 }, headers)
      }
      if (openclawState.qr && Date.now() - openclawState.qrAt < 55000) {
        return send(res, 200, { success: true, provider: 'wechat', status: 'pending', qrcode_url: openclawState.qr, qrcodeUrl: openclawState.qr, expiresAt: new Date(openclawState.qrAt + 55000).toISOString(), pollIntervalMs: 1500 }, headers)
      }
      queueOpenclawCommand('connect')
      const qr = await waitOpenclawQr(60000)
      if (qr) {
        return send(res, 200, { success: true, provider: 'wechat', status: 'pending', qrcode_url: qr, qrcodeUrl: qr, expiresAt: new Date(Date.now() + 55000).toISOString(), pollIntervalMs: 1500 }, headers)
      }
      return send(res, 504, { success: false, code: 'openclaw.agent_timeout', message: '本机微信机器人助手没有响应，请确认 OpenClaw sidecar 正在运行。' }, headers)
    }
    const proto = String(req.headers['x-forwarded-proto'] ?? (req.socket.encrypted ? 'https' : 'http')).split(',')[0]
    const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '127.0.0.1:8787').split(',')[0]
    const base = process.env.PUBLIC_BASE_URL ?? `${proto}://${host}`
    return send(res, 200, { success: true, provider: 'wechat', status: wechatConnected() ? 'connected' : 'pending', qrcode_url: `${base}/wechat-bridge`, qrcodeUrl: `${base}/wechat-bridge`, expiresAt: new Date(Date.now() + 10 * 60000).toISOString(), pollIntervalMs: 1500 }, headers)
  }
  if (p === '/v1/channels/wechat/qr') {
    const fresh = openclawState.qr && Date.now() - openclawState.qrAt < 55000
    return send(res, 200, {
      qrcode_url: fresh ? openclawState.qr : '',
      generatedAt: openclawState.qrAt ? new Date(openclawState.qrAt).toISOString() : null,
      expiresAt: openclawState.qrAt ? new Date(openclawState.qrAt + 55000).toISOString() : null,
    }, headers)
  }
  if (p === '/v1/channels/default') {
    if (req.method === 'GET') {
      if (wechatConnected()) {
        const channel = CHANNELS.data.find((c) => c.type === 'wechat')
        return send(res, 200, {
          object: 'channel_connection', provider: 'wechat', name: channel?.name ?? '微信', type: 'local_bridge',
          iconUrl: mapAssetUrl(channel?.logoUrl ?? ''), connectionId: channel?.id ?? 'wechat-bridge',
          connectedAt: openclawConnected()
            ? new Date(openclawState.lastSeen).toISOString()
            : (wechatBridgeConnected()
                ? new Date(wechatBridge.connectedAt || wechatBridge.lastSeen).toISOString()
                : (wechatOfficial.verifiedAt || now())), isDefault: true,
          details: { wxId: wechatBridge.name || 'WeChat Bridge', transport: 'local-bridge' },
        }, headers)
      }
      return send(res, 404, { error: 'channels.no_default', message: 'No default channel' }, headers)
    }
    if (req.method === 'DELETE') {
      if (OPENCLAW_BRIDGE_SECRET) {
        queueOpenclawCommand('disconnect')
        openclawState.connected = false
      }
      return send(res, 200, { success: true }, headers)
    }
    return send(res, 200, { success: true }, headers)
  }
  if (p === '/v1/channels/disconnect') {
    if (OPENCLAW_BRIDGE_SECRET) {
      queueOpenclawCommand('disconnect')
      openclawState.connected = false
    }
    for (const channel of CHANNELS.data) {
      channel.status = 'disconnected'
      channel.isDefault = false
      channel.connectedAt = ''
      channel.details = {}
    }
    return send(res, 200, { success: true, status: 'disconnected' }, headers)
  }
  if (p.startsWith('/v1/channels/') && (req.method === 'POST' || req.method === 'DELETE')) {
    return send(res, 400, {
      success: false, code: 'channels.unsupported',
      message: '本地后端暂不支持连接微信/Telegram；需要真实渠道授权和云端回调',
    }, headers)
  }
  if (p === '/v1/devices') {
    if (req.method === 'DELETE') {
      return send(res, 400, { success: false, code: 'devices.cannot_remove_current', message: '不能删除当前设备' }, headers)
    }
    return send(res, 200, DEVICES, headers)
  }
  if (p.startsWith('/v1/devices/') && req.method === 'DELETE') {
    return send(res, 400, { success: false, code: 'devices.cannot_remove_current', message: '不能删除当前设备' }, headers)
  }
  if (p === '/v1/pricing/model-option') {
    if (req.method === 'PUT' || req.method === 'POST') {
      const optionId = String(body?.optionId ?? '')
      if (optionId) selectedModelOption = optionId
    }
    return send(res, 200, ok({ modelOptions: { ...MODEL_OPTIONS, selectedOptionId: selectedModelOption } }), headers)
  }
  if (p === '/v1/pricing/resets') {
    if (req.method === 'POST') {
      return send(res, 409, { success: false, code: 'pricing.reset_unavailable', message: 'No reset is available.', data: null }, headers)
    }
    return send(res, 200, ok(REAL_PRICING_RESETS), headers)
  }
  if (p === '/v1/pricing/contact-us') {
    if (req.method === 'POST') return send(res, 200, ok({ ticketId: `local-${Date.now()}`, received: true }), headers)
    return send(res, 200, ok({ contactUs: REAL_CONTACT_US }), headers)
  }
  if (p === '/v1/growth/invitations/config') return send(res, 200, ok(REAL_GROWTH_CONFIG), headers)
  if (p === '/v1/pricing/plans') return send(res, 200, ok({ items: [] }), headers)
  if (p === '/v1/pricing/billing') return send(res, 200, ok({ items: [], paging: { nextCursor: null, hasMore: false } }), headers)
  if (p.startsWith('/v1/onboarding/')) return send(res, 200, ok({ steps: [], completed: true }), headers)
  if (p === '/v1/bff/profile') {
    if (req.method === 'PATCH' || req.method === 'PUT') {
      const name = body?.preferredName ?? body?.name ?? body?.profile?.preferredName
      if (typeof name === 'string' && name.trim()) profileState.preferredName = name.trim()
      const avatar = body?.avatarUrl ?? body?.profile?.avatarUrl
      if (typeof avatar === 'string' && avatar.trim()) profileState.avatarUrl = avatar.trim()
      persistProfileState()
    }
    const profile = mapAssetsDeep(JSON.parse(JSON.stringify(REAL_BFF_PROFILE)))
    if (profileState.preferredName && profile.me?.profile) {
      profile.me.profile.preferredName = profileState.preferredName
    }
    if (profileState.avatarUrl && profile.me?.profile) {
      profile.me.profile.avatarUrl = mapAssetUrl(profileState.avatarUrl)
    }
    return send(res, 200, profile, headers)
  }
  if (p === '/v1/conversations/unread-status' || p === '/v1/unread-status') {
    return send(res, 200, ok({ hasUnread: false, unreadCount: 0 }), headers)
  }
  if (p === '/v1/conversations/read-position' || p === '/v1/conversations/read-position/flush') {
    return send(res, 200, { success: true, code: 'common.ok', message: 'ok', data: { messageId: null, cursor: null, updatedAt: now() } }, headers)
  }
  if (p.startsWith('/v1/conversations/') && p.endsWith('/read-position')) {
    return send(res, 200, { success: true, code: 'common.ok', message: 'ok', data: { messageId: null, cursor: null, updatedAt: now() } }, headers)
  }
  if (p === '/v1/conversations/presentation') {
    return send(res, 200, {
      success: true, code: 'common.ok', message: 'ok',
      data: { enabled: true, serverTime: now(), presentation: null },
    }, headers)
  }
  if (p === '/v1/conversations/messages') {
    const conversationId = url.searchParams.get('conversationId') ?? USER.id
    const wanted = new Set([conversationId])
    if (conversationId === USER.id) wanted.add('local-conversation')
    const merged = new Map()
    for (const m of seededMessages) {
      if (wanted.has(m.conversationId)) merged.set(m.id, m)
    }
    for (const m of store.messages) {
      if (!wanted.has(m.conversationId)) continue
      const { text, ...rest } = m
      merged.set(m.id, rest)
    }
    const items = [...merged.values()]
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      .slice(-100)
      .map((m, i) => {
        const { scopeKey, segmentId, segmentOrder, appliedEpoch, cacheAdmission, localCreatedAt, ...clean } = m
        return {
        ...clean,
        conversationId,
        cursor: Buffer.from(JSON.stringify({
          v: 1,
          t: (Date.parse(m.createdAt) || Date.now()) + i,
          id: m.id,
        })).toString('base64url'),
      }})
    return send(res, 200, {
      success: true, code: 'common.ok', message: 'ok',
      data: { items, paging: { nextCursor: null, hasMore: false } },
    }, headers)
  }
  if (p === '/v1/memories/about-user') {
    const content = memoryFullContent()
    return send(res, 200, {
      fullContent: content,
      plainContent: content,
      compactFiles: [],
      updatedAt: memoryEntries.at(-1)?.updatedAt ?? seededProfile?.createdAt ?? now(),
    }, headers)
  }
  if (p === '/v1/memories/overview') {
    const updatedAt = memoryEntries.at(-1)?.updatedAt ?? seededProfile?.createdAt ?? now()
    return send(res, 200, ok({
      enableHealth: true,
      items: [
        { type: 'memorySummary', state: 'ready', fullContent: memoryFullContent(), plainContent: memoryFullContent(), compactFiles: [], updatedAt },
        { type: 'healthSummary', title: '健康', state: 'empty', metricCount: 0, noteCount: 0, keySignals: [], updatedAt },
        { type: 'recordingNoteSummary', state: 'empty', count: 0, updatedAt },
      ],
    }), headers)
  }
  if (p === '/v1/memories/entries') {
    if (req.method === 'POST') {
      const title = String(body?.title ?? '').trim() || '未命名记忆'
      const content = String(body?.content ?? '').trim()
      if (!content) return send(res, 400, { success: false, code: 'memory.empty', message: 'content required' }, headers)
      const id = String(body?.id ?? `mem_${crypto.randomUUID()}`)
      const existing = memoryEntries.find((entry) => entry.id === id)
      const nowIso = now()
      const entry = {
        id,
        title,
        content,
        tags: Array.isArray(body?.tags) ? body.tags.map(String).slice(0, 20) : [],
        kind: String(body?.kind ?? existing?.kind ?? 'knowledge').slice(0, 32),
        importance: Number.isFinite(Number(body?.importance)) ? Math.max(0, Math.min(1, Number(body.importance))) : (existing?.importance ?? 0.5),
        embedding: Array.isArray(body?.embedding) ? body.embedding.slice(0, 1024).map(Number).filter(Number.isFinite) : existing?.embedding,
        source: String(body?.source ?? 'clawbot'),
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      }
      if (existing) Object.assign(existing, entry)
      else memoryEntries.push(entry)
      persistMemoryEntries()
      return send(res, 200, ok(entry), headers)
    }
    return send(res, 200, ok({ items: memoryEntries.slice().reverse(), hasMore: false }), headers)
  }
  if (p.startsWith('/v1/memories/entries/')) {
    const id = decodeURIComponent(p.slice('/v1/memories/entries/'.length))
    const idx = memoryEntries.findIndex((entry) => entry.id === id)
    if (idx < 0) return send(res, 404, { success: false, code: 'memory.not_found', message: 'memory not found' }, headers)
    if (req.method === 'DELETE') {
      memoryEntries.splice(idx, 1)
      persistMemoryEntries()
      return send(res, 200, { success: true }, headers)
    }
    if (req.method === 'PATCH' || req.method === 'PUT') {
      if (typeof body?.title === 'string') memoryEntries[idx].title = body.title
      if (typeof body?.content === 'string') memoryEntries[idx].content = body.content
      if (Array.isArray(body?.tags)) memoryEntries[idx].tags = body.tags.map(String)
      memoryEntries[idx].updatedAt = now()
      persistMemoryEntries()
      return send(res, 200, ok(memoryEntries[idx]), headers)
    }
    return send(res, 200, ok(memoryEntries[idx]), headers)
  }
  if (p === '/v1/memories/knowledge-base') {
    const groups = new Map()
    for (const entry of memoryEntries) {
      const kind = entry.kind || 'knowledge'
      if (!groups.has(kind)) groups.set(kind, [])
      groups.get(kind).push(entry)
    }
    return send(res, 200, ok({
      total: memoryEntries.length,
      groups: [...groups].map(([kind, items]) => ({ kind, count: items.length, items })),
    }), headers)
  }
  if (p === '/v1/memories/search') {
    const q = String(url.searchParams.get('q') ?? '').trim().toLowerCase()
    const items = q
      ? memoryEntries.filter((entry) => `${entry.title}
${entry.content}
${(entry.tags ?? []).join(' ')}`.toLowerCase().includes(q))
      : memoryEntries.slice().reverse()
    return send(res, 200, ok({ items, hasMore: false }), headers)
  }
  if (p === '/v1/memories') {
    const items = memoryEntries.map((entry) => ({ id: entry.id, type: 'about_user', title: entry.title, content: entry.content, updatedAt: entry.updatedAt }))
    if (seededProfile?.userFacts) items.unshift({ id: 'about-user', type: 'about_user', title: '关于 sheep', content: seededProfile.userFacts, updatedAt: seededProfile?.createdAt ?? now() })
    return send(res, 200, ok({ items, hasMore: false }), headers)
  }
  if (p.startsWith('/v1/memories/')) {
    return send(res, 200, ok({ items: [], hasMore: false }), headers)
  }
  if (p === '/v2/tasks') {
    return send(res, 200, ok({ items: [], paging: { nextCursor: null, hasMore: false } }), headers)
  }
  if (p === '/v1/tasks/templates/types') {
    return send(res, 200, ok({
      items: [{ type: 'daily', typeName: '日常' }, { type: 'work', typeName: '工作' }],
      paging: { nextCursor: null, hasMore: false },
    }), headers)
  }
  if (p === '/v1/tasks/templates/daily') {
    return send(res, 200, ok({
      items: [
        { name: '晨间简报', description: '每天早上汇总天气、日程和今天最要紧的三件事', instruction: '每天早上 8 点给我一份晨间简报：今天的天气、日程安排，以及最要紧的三件事。', icon: 'news-01' },
        { name: '运动打卡', description: '记录每天的运动量，给出下一步的训练建议', instruction: '每天晚上 9 点提醒我记录今天的运动，并根据本周的完成情况给出明天的训练建议。', icon: 'workout-run' },
        { name: '睡前复盘', description: '回顾今天完成了什么，列出明天的计划', instruction: '每天晚上 10 点帮我回顾今天完成的事情，并列出明天最重要的三项计划。', icon: 'moon-02' },
        { name: '生日提醒', description: '提前一周提醒重要的人的生日，并给出礼物建议', instruction: '在家人和朋友生日前一周提醒我，并根据对方的喜好推荐几样礼物。', icon: 'birthday-cake' },
      ],
      paging: { nextCursor: null, hasMore: false },
    }), headers)
  }
  if (p === '/v1/tasks/templates/work') {
    return send(res, 200, ok({
      items: [
        { name: '会议纪要', description: '把会议要点整理成结论和待办', instruction: '会后帮我把会议要点整理成纪要：结论、待办事项、负责人和截止时间。', icon: 'presentation-01' },
        { name: '邮件摘要', description: '每天下午汇总未读邮件里的重点', instruction: '每个工作日下午 5 点汇总今天的未读邮件，标出需要我回复的重点。', icon: 'mail-01' },
        { name: '周报草稿', description: '根据本周完成的事项生成周报初稿', instruction: '每周五下午根据本周完成的事项，帮我写一份周报初稿，按项目分组。', icon: 'note-edit' },
        { name: '行业动态', description: '每周收集行业新闻和竞品发布', instruction: '每周一早上整理上周的行业新闻和竞品发布，挑出最值得关注的五条。', icon: 'chart-line-data-01' },
      ],
      paging: { nextCursor: null, hasMore: false },
    }), headers)
  }
  if (p === '/v1/composer/suggestions') {
    const surface = url.searchParams.get('surface') ?? ''
    const SUGGESTIONS = {
      schedule_create: [
        { id: 'schedule-daily-brief', title: '每天早上给我一份晨间简报', instruction: '创建一个每天早上给我发晨间简报的定时任务', icon: 'sunrise' },
        { id: 'schedule-weekly-review', title: '每周五准备进度回顾', instruction: '创建一个每周五准备本周进度回顾的定时任务', icon: 'calendar' },
        { id: 'schedule-monthly-report', title: '每月一号生成月报', instruction: '创建一个每月一号生成上月总结报告的定时任务', icon: 'document' },
      ],
      task_create: [
        { id: 'task-review-materials', title: '把材料整理成可评审的方案', instruction: '把我提供的材料整理成一份可以直接评审的方案', icon: 'document' },
        { id: 'task-research-topic', title: '调研一个主题并总结', instruction: '调研我提供的主题，总结关键发现并附上来源', icon: 'search' },
        { id: 'task-plan-project', title: '制定一份可执行的项目计划', instruction: '制定一份包含里程碑、负责人和风险的项目计划', icon: 'list' },
      ],
    }
    const items = SUGGESTIONS[surface]
    if (!items) return send(res, 400, { error: 'Unsupported composer suggestion surface' }, headers)
    return send(res, 200, { success: true, code: 'common.ok', data: { surface, items } }, headers)
  }
  if (p === '/v1/automations') {
    const guide = { showTryItOut: false, label: '', message: '', ref: 'gref.v1.placeholder' }
    const normalize = (item) => ({ ...item, systemType: item.systemType ?? '', expired: item.expired ?? false, guide: item.guide ?? guide })
    if (req.method === 'POST') {
      const nowIso = now()
      const prompt = String(body?.taskPrompt ?? body?.instruction ?? body?.prompt ?? '').trim()
      const name = String(body?.name ?? '').trim() || prompt.slice(0, 18) || '新任务'
      const cron = String(body?.cron ?? body?.schedule?.cron ?? '').trim()
      const timezone = String(body?.timezone ?? body?.schedule?.timezone ?? 'Asia/Shanghai')
      const item = {
        object: 'automation',
        id: `local-${crypto.randomUUID()}`,
        name,
        iconName: 'cron',
        description: prompt,
        showDescription: true,
        enabled: true,
        canChangeStatus: true,
        schedule: {
          type: cron ? 'cron' : 'manual',
          cron: cron || undefined,
          timezone,
          displayText: String(body?.displayText ?? (cron ? `Cron ${cron}` : '手动')),
          dailyMulti: false,
        },
        taskPrompt: prompt,
        notifyPolicy: 'always',
        createdAt: nowIso,
        updatedAt: nowIso,
        nextRunAt: null,
        nextRunAtText: '',
        status: 'active',
        source: 'clawbot',
      }
      localAutomations.push(item)
      persistLocalAutomations()
      return send(res, 200, ok(item), headers)
    }
    const status = url.searchParams.get('status')
    const all = [...REAL_AUTOMATIONS, ...localAutomations]
    const items = (status ? all.filter((item) => item.status === status) : all).map(normalize)
    return send(res, 200, { object: 'list', data: items, nextCursor: '', hasMore: false }, headers)
  }
  if (p.startsWith('/v1/automations/') && !p.startsWith('/v1/automations/view') && !p.startsWith('/v1/automations/templates')) {
    const id = decodeURIComponent(p.slice('/v1/automations/'.length))
    const idx = localAutomations.findIndex((item) => item.id === id)
    if (idx < 0) return send(res, 404, { success: false, code: 'automation.not_found', message: '任务不存在' }, headers)
    if (req.method === 'DELETE') {
      localAutomations.splice(idx, 1)
      persistLocalAutomations()
      return send(res, 200, { success: true }, headers)
    }
    if (req.method === 'PATCH' || req.method === 'PUT') {
      if (typeof body?.enabled === 'boolean') localAutomations[idx].enabled = body.enabled
      if (typeof body?.name === 'string' && body.name.trim()) localAutomations[idx].name = body.name.trim()
      if (typeof body?.taskPrompt === 'string') localAutomations[idx].taskPrompt = body.taskPrompt
      localAutomations[idx].updatedAt = now()
      persistLocalAutomations()
      return send(res, 200, ok(localAutomations[idx]), headers)
    }
    return send(res, 200, ok(localAutomations[idx]), headers)
  }
  if (p === '/v1/automations/view') {
    const groups = ['active', 'inactive'].map((status) => {
      const guide = { showTryItOut: false, label: '', message: '', ref: 'gref.v1.placeholder' }
      const data = REAL_AUTOMATIONS.filter((item) => item.status === status).map((item) => ({ ...item, systemType: item.systemType ?? '', expired: item.expired ?? false, guide: item.guide ?? guide }))
      return { key: { status }, count: data.length, data, nextCursor: null, hasMore: false }
    })
    return send(res, 200, { groupBy: ['status'], groups }, headers)
  }
  if (p === '/v1/model-services/custom-models/configs') {
    return send(res, 200, ok(CUSTOM_CONFIGS), headers)
  }
  if (p === '/v1/model-services/custom-models/test') {
    return send(res, 200, ok({ passed: true, testedAt: now() }), headers)
  }
  if (p === '/v1/model-services/custom-models' && req.method === 'POST') {
    const providerId = String(body?.providerId ?? 'custom')
    const providerName = String(body?.name ?? providerId)
    const incoming = Array.isArray(body?.models) && body.models.length
      ? body.models
      : [{ modelId: `${providerId}-default`, name: providerName }]
    const configId = `cfg_${Date.now()}`
    const models = incoming.map((m, idx) => {
      const modelId = String(m?.modelId ?? m?.id ?? `${providerId}-${idx + 1}`)
      return { modelId, name: String(m?.name ?? modelId), optionId: String(m?.optionId ?? modelId), isSelected: idx === 0 }
    })
    const config = {
      configId,
      provider: { providerId, name: providerName, logoUrl: null },
      credentialHint: '已保存（本地内存）',
      optionId: models[0].optionId,
      models,
    }
    const runtimeBase = String(body?.baseUrl ?? body?.endpoint ?? body?.apiBaseUrl ?? body?.apiBase ?? '').trim()
    const runtimeKey = String(body?.apiKey ?? body?.key ?? '')
    const runtimeModel = String(body?.modelId ?? body?.model ?? models[0]?.modelId ?? '')
    if (runtimeBase) modelRuntimeConfigs.set(configId, { baseUrl: runtimeBase, apiKey: runtimeKey, model: runtimeModel })
    CUSTOM_CONFIGS.items.push(config)
    modelSelection = { type: 'custom', optionId: config.optionId }
    return send(res, 200, ok({ selection: modelSelection, config }), headers)
  }
  if (p.startsWith('/v1/model-services/custom-models/')) {
    const rest = p.slice('/v1/model-services/custom-models/'.length)
    const configId = decodeURIComponent(rest.replace(/\/test$/u, ''))
    const config = CUSTOM_CONFIGS.items.find((c) => c.configId === configId)
    if (!config) return send(res, 404, { error: 'model_config_not_found', configId }, headers)
    if (rest.endsWith('/test')) return send(res, 200, ok({ passed: true, testedAt: now() }), headers)
    if (req.method === 'DELETE') {
      modelRuntimeConfigs.delete(configId)
      CUSTOM_CONFIGS.items = CUSTOM_CONFIGS.items.filter((c) => c.configId !== configId)
      return send(res, 200, ok({ selection: modelSelection, config: null }), headers)
    }
    if (req.method === 'PUT') {
      if (typeof body?.name === 'string') config.provider.name = body.name
      if (typeof body?.apiKey === 'string') config.credentialHint = '已更新（本地内存）'
      const runtime = modelRuntimeConfigs.get(configId) ?? {}
      const baseUrl = String(body?.baseUrl ?? body?.endpoint ?? body?.apiBaseUrl ?? body?.apiBase ?? runtime.baseUrl ?? '').trim()
      const apiKey = String(body?.apiKey ?? body?.key ?? runtime.apiKey ?? '')
      const model = String(body?.modelId ?? body?.model ?? runtime.model ?? config.models?.[0]?.modelId ?? '')
      if (baseUrl) modelRuntimeConfigs.set(configId, { baseUrl, apiKey, model })
      return send(res, 200, ok({ selection: modelSelection, config }), headers)
    }
  }
  if (p === '/v1/automations/templates') {
    return send(res, 200, ok({ items: REAL_AUTOMATION_TEMPLATES, paging: { nextCursor: '', hasMore: false } }), headers)
  }
  if (p === '/v2/bff/profile') {
    const text = seededProfile?.agentCharacter ?? ''
    return send(res, 200, {
      success: true, code: 'common.ok', message: 'ok',
      data: {
        me: {
          preferredName: seededProfile?.preferredName ?? USER.name,
          avatarUrl: mapAssetUrl(seededProfile?.avatarUrl ?? ''),
          agent: {
            name: seededProfile?.agentName ?? '小猪',
            avatarUrl: mapAssetUrl(seededProfile?.agentAvatarUrl ?? ''),
            avatarStatus: seededProfile?.agentAvatarUrl ? 'ready' : 'none',
            character: { value: 'warm', text },
            relationshipStartedAt: seededProfile?.createdAt ?? now(),
          },
        },
        diaries: { items: [], paging: { total: 0, hasMore: false } },
        cheer: { id: '00000000-0000-4000-8000-000000000000', text: '', generatedAt: now(), isRead: true },
        rapport: {
          currentPoints: 0, nextLevelPoints: 100, progress: 0, isMaxLevel: false,
          currentLevel: { key: '1', name: '初识', description: '', points: 0 }, updatedAt: now(),
        },
      },
    }, headers)
  }
  if (p === '/v1/scheduled-actions') {
    return send(res, 200, { success: true, code: 'common.ok', message: 'ok', data: { items: [], paging: { nextCursor: null, hasMore: false } } }, headers)
  }
  if (p === '/v1/agents/me' || p === '/v1/agents/default') {
    return send(res, 200, {
      id: 'agent-local', userId: USER.id,
      name: seededProfile?.agentName ?? '小猪',
      agentName: seededProfile?.agentName ?? '小猪',
      aboutMe: seededProfile?.aboutMe ?? '',
      agentCharacter: seededProfile?.agentCharacter ?? '',
      userFacts: seededProfile?.userFacts ?? '',
      avatarUrl: mapAssetUrl(seededProfile?.agentAvatarUrl ?? ''),
      agentAvatarUrl: mapAssetUrl(seededProfile?.agentAvatarUrl ?? ''),
      agentAvatarStatus: seededProfile?.agentAvatarUrl ? 'ready' : 'none',
      agentProfileUpdatedAt: seededProfile?.createdAt ?? now(),
      userFactsUpdatedAt: seededProfile?.createdAt ?? now(),
      skillsCount: seededCounters.skills,
      automationsCount: seededCounters.automations,
      connectorsCount: seededCounters.connectors,
      channelsCount: seededCounters.channels,
      createdAt: seededProfile?.createdAt ?? now(), updatedAt: now(),
    }, headers)
  }
  if (p === '/v1/timeline') {
    return send(res, 200, { object: 'list', data: [] }, headers)
  }
  if (p === '/v1/registry/devices' || p === '/v1/push-tokens') {
    return send(res, 200, ok({ items: [] }), headers)
  }
  if (p === '/v1/ws-ticket' || p === '/ws-ticket') {
    if (REQUIRE_AUTH && !isAuthorized(req)) {
      return send(res, 401, { success: false, code: 'auth.unauthenticated', message: 'Unauthorized' }, headers)
    }
    const ticket = crypto.randomBytes(24).toString('base64url')
    const expiresAt = Date.now() + 60000
    wsTickets.set(ticket, expiresAt)
    if (wsTickets.size > 500) {
      for (const [key, exp] of wsTickets) if (exp < Date.now()) wsTickets.delete(key)
    }
    return send(res, 200, { ticket, expiresAt: new Date(expiresAt).toISOString() }, headers)
  }

  // conversations / messages (shape-tolerant)
  if (req.method === 'GET' && (p === '/v3/conversations' || p === '/v1/conversations')) {
    return send(res, 200, ok({ items: store.conversations, paging: { hasMore: false, nextCursor: null } }), headers)
  }
  if (req.method === 'POST' && (p === '/v3/conversations' || p === '/v1/conversations')) {
    const c = ensureConversation(body.id ?? uid('conv'))
    return send(res, 200, ok(c), headers)
  }
  if (req.method === 'GET' && /^\/(v1|v2|v3)\/messages$/.test(p)) {
    return send(res, 200, ok({ items: store.messages, paging: { hasMore: false, nextCursor: null } }), headers)
  }

  const msgPost = req.method === 'POST' && (
    /^\/(v1|v2)\/messages$/.test(p) ||
    /^\/v3\/conversations\/([^/]+)\/messages$/.test(p) ||
    p === '/v1/today-pages/send-message'
  )
  if (msgPost) {
    try { fs.appendFileSync(path.join(ROOT, 'messages-body.log'), raw + '\n') } catch { /* ignore */ }
    const conversationId = p.match(/^\/v3\/conversations\/([^/]+)\/messages$/)?.[1] ?? body.conversationId ?? USER.id
    ensureConversation(conversationId)
    const text = extractText(body)
    const userMsg = addMessage(conversationId, 'user', text, {
      ...(body.clientMessageId ? { clientMessageId: body.clientMessageId } : {}),
    })
    // Canonical clients expect `{ canonicalMessage }` for POST /v1/messages.
    if (p === '/v1/messages') {
      setTimeout(() => { void respondToChat(text, conversationId, userMsg) }, 1200)
      return send(res, 200, { canonicalMessage: userMsg }, headers)
    }
    let replyText = ''
    let error
    try { replyText = await runChatWithMcpTools([{ role: 'user', content: text || '你好' }]) } catch (e) { error = String(e.message ?? e) }
    const assistantMsg = addMessage(conversationId, 'assistant', replyText || (error ? `本地模型调用失败：${error}` : ''))
    return send(res, 200, ok({
      message: assistantMsg, canonicalMessage: assistantMsg, userMessage: userMsg, conversationId,
      ...(error ? { error } : {}),
    }), headers)
  }

  if (p === '/v1/today-pages/latest') {
    return send(res, 200, {
      html: '',
      updatedAt: now(),
      hasTodayPageV2: true,
      refresh: { nextRunAt: now(), timezone: 'Asia/Shanghai', routine: 'morning-brief' },
      welcome: { page: '', chat: { deepLink: '', label: '' } },
      welcomeSurface: {
        hello: `Hello ${USER.name}`,
        connectors: [],
        welcome: { page: '', chat: { deepLink: '', label: '' } },
      },
    }, headers)
  }
  if (p === '/v2/today-pages') {
    return send(res, 200, {
      batches: seededBatches.map((b) => ({
        ...b,
        title: b.title ?? '',
        debugRunId: b.debugRunId ?? '00000000',
      })),
      nextCursor: '',
      hasMore: false,
      serverTime: now(),
      showGetLatestBriefCard: false,
    }, headers)
  }
  if (req.method === 'GET' && (p.startsWith('/v2/today-pages/bundles/') || p.startsWith('/v3/today/bundles/'))) {
    const file = p.split('/').pop() ?? ''
    const hash = file.replace(/\.tckb$/u, '')
    const realFile = path.join(WIDGET_BUNDLE_DIR, 'real', `${hash}.tckb`)
    const item = widgetBundleByHash.get(hash)
    if (!item && !fs.existsSync(realFile)) return send(res, 404, { error: 'today_page.bundle_not_found', hash }, headers)
    try {
      const bytes = fs.existsSync(realFile)
        ? fs.readFileSync(realFile)
        : fs.readFileSync(path.join(WIDGET_BUNDLE_DIR, 'tckb', item.file))
      res.writeHead(200, {
        'content-type': 'application/octet-stream',
        'content-length': bytes.length,
        'cache-control': 'public, max-age=31536000, immutable',
        'access-control-allow-origin': '*',
        'cross-origin-resource-policy': 'same-origin',
        'x-content-type-options': 'nosniff',
      })
      return res.end(bytes)
    } catch {
      return send(res, 404, { error: 'today_page.bundle_not_found', hash }, headers)
    }
  }
  if (p === '/v2/today-pages/briefs/preferences' && req.method === 'GET') {
    return send(res, 200, { success: true, code: 'common.ok', message: '成功', data: briefPrefs }, headers)
  }
  const briefPrefMatch = p.match(/^\/v2\/today-pages\/briefs\/(morning|evening)\/(preference|enabled|schedule)$/u)
  if (briefPrefMatch && (req.method === 'PUT' || req.method === 'POST')) {
    const [, id, action] = briefPrefMatch
    if (action === 'preference') {
      const text = typeof body?.text === 'string' ? body.text.slice(0, 2000) : ''
      briefPrefs[id].text = text
      briefPrefs[id].isDefault = false
      briefPrefs[id].version = String(body?.saveId ?? body?.baseVersion ?? Date.now())
      return send(res, 200, { success: true, code: 'common.ok', message: '成功', data: briefPrefs }, headers)
    }
    const item = briefsState.items.find((b) => b.id === id || b.kind === body?.kind)
    if (item) {
      if (action === 'enabled') item.enabled = Boolean(body?.enabled)
      if (action === 'schedule' && body?.schedule && typeof body.schedule === 'object') item.schedule = body.schedule
    }
    return send(res, 200, { success: true, code: 'common.ok', message: '成功', data: {} }, headers)
  }
  if (p === '/v2/today-pages/briefs' && req.method === 'GET') {
    return send(res, 200, { success: true, code: 'common.ok', message: '成功', data: briefsState }, headers)
  }
  if (p.startsWith('/v2/today-pages/briefs')) {
    return send(res, 200, { success: true, code: 'common.ok', message: '成功', data: { items: [] } }, headers)
  }
  if (p.startsWith('/v2/today-pages/')) {
    return send(res, 200, { success: true, code: 'common.ok', message: 'ok', data: { items: [], batches: [], hasMore: false } }, headers)
  }
  if (p === '/v1/devices') {
    return send(res, 200, ok({ devices: [{ id: 'local-device', name: 'Today Local', platform: 'windows' }] }), headers)
  }
  if (p === '/registry/devices') {
    return send(res, 200, {
      device: {
        id: 'local-device', name: 'Today Local', clientPlatform: 'web', clientType: 'web-dashboard',
        platform: 'windows', notificationEnabled: false, createdAt: now(), updatedAt: now(),
      },
    }, headers)
  }

  if (req.method === 'GET' && /^\/v1\/today-pages\//.test(p)) {
    return send(res, 200, ok({ items: [], batches: [], cards: [], hasMore: false }), headers)
  }
  if (req.method === 'GET' && /^\/v1\/memories/.test(p)) {
    return send(res, 200, ok({ items: [], hasMore: false }), headers)
  }
  if (req.method === 'GET' && /^\/v1\/files\//.test(p)) {
    return send(res, 200, ok({ items: [] }), headers)
  }

  const fb = fail('not_found', `local backend: no handler for ${req.method} ${p}`, 404)
  return send(res, fb.status, fb.body, headers)
}

function makeServer(kind) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host ?? '127.0.0.1'}`)
    let status = 0
    const origWriteHead = res.writeHead.bind(res)
    res.writeHead = (s, ...args) => { status = s; return origWriteHead(s, ...args) }
    res.on('finish', () => {
      logRequest(req, kind, res.statusCode, { bodyPreview: req.method === 'POST' ? undefined : undefined })
    })
    try {
      if (kind === 'auth') await handleAuth(req, res, url)
      else await handleApi(req, res, url)
    } catch (e) {
      console.error(e)
      send(res, 500, { success: false, code: 'internal', message: String(e.message ?? e) }, corsHeaders(req))
    }
  })
}

const authServer = makeServer('auth')
authServer.listen(8788, '127.0.0.1', () => console.log('[today-server] auth on http://127.0.0.1:8788'))

const apiServer = makeServer('api')
apiServer.listen(8787, '127.0.0.1', () => console.log('[today-server] api on http://127.0.0.1:8787'))

// ---------- websocket ----------
const wss = new WebSocketServer({
  server: apiServer,
  path: '/ws',
  verifyClient: (info, cb) => {
    if (!REQUIRE_AUTH) return cb(true)
    try {
      const ticket = new URL(info.req.url, 'http://127.0.0.1').searchParams.get('ticket') ?? ''
      const exp = wsTickets.get(ticket)
      if (exp && exp > Date.now()) return cb(true)
    } catch { /* ignore */ }
    return cb(false, 401, 'Unauthorized')
  },
})
wss.on('connection', (ws, req) => {
  wsClients.add(ws)
  fs.appendFileSync(LOG, JSON.stringify({ ts: now(), host: 'api', event: 'ws-open', url: req.url }) + '\n')
  ws.on('close', () => wsClients.delete(ws))
  ws.on('message', (data) => {
    let msg = null
    try { msg = JSON.parse(String(data)) } catch { /* ignore */ }
    fs.appendFileSync(LOG, JSON.stringify({ ts: now(), host: 'api', event: 'ws-message', message: msg }) + '\n')
    if (!msg || typeof msg !== 'object') return
    if (msg.type === 'device.resume') {
      ws.send(JSON.stringify({ type: 'cloud.resume_failed' }))
      return
    }
    if (msg.type === 'device.hello' || msg.type === 'cloud.hello') {
      ws.send(JSON.stringify({
        type: 'cloud.hello_ack',
        messageProtocolVersion: 'canonical-v1',
        sessionId: 'local-ws-session',
        heartbeatIntervalMs: 25000,
        replayedCount: 0,
      }))
      return
    }
    if (msg.type === 'device.heartbeat' || msg.type === 'client.heartbeat') {
      ws.send(JSON.stringify({ type: 'cloud.heartbeat_ack' }))
      return
    }
    if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong', ts: now() }))
  })
})
console.log('[today-server] ws on ws://127.0.0.1:8787/ws')
