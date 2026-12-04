import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { localLoginResponse } from '../../desktop/src/app/modules/local-login/index.mjs'
import { resolveLocalApiTarget, hasLocalSurfaceContext } from '../../desktop/src/app/modules/local-api/utils.mjs'

const desktop = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../desktop')
const require = createRequire(path.join(desktop, 'package.json'))
const { build } = require('esbuild')
async function loadModule(relative, stubs = [], electronAppRoot) {
  const target = path.join(desktop, relative)
  const { outputFiles } = await build({
    stdin: { contents: `import 'reflect-metadata'; export * from ${JSON.stringify(target.replaceAll('\\', '/'))}`, resolveDir: desktop, loader: 'js' },
    bundle: true, write: false, platform: 'node', target: 'node22', format: 'esm',
    resolveExtensions: ['.ts', '.mjs', '.js', '.json'],
    plugins: [{ name: 'isolated-unit-dependencies', setup(b) {
      b.onResolve({ filter: /.*/ }, args => {
        if (args.path === 'electron' && electronAppRoot) return { path: 'unit-electron', namespace: 'unit-electron' }
        if (args.importer && path.resolve(args.importer) === target && stubs.includes(args.path)) return { path: 'unit-stubs', namespace: 'unit' }
      })
      b.onLoad({ filter: /.*/, namespace: 'unit-electron' }, () => ({ contents: `export const app = { getAppPath: () => ${JSON.stringify(electronAppRoot)} };`, loader: 'js' }))
      b.onLoad({ filter: /.*/, namespace: 'unit' }, () => ({ contents: ['AccountShellService','AccountConfig','AccountHttpClient','AccountSessionTokenClient','AccountAuthClient','AccountProfileClient','AccountIsolatedSessionProvider','AccountRevocation','AccountLocalCredentialsClient','DefaultAccountAuthenticator','AccountState','AccountSettings','EncryptedAccountCredentialStore','AccountSessionTransition','AdapterLogger'].map(name => `export class ${name} {}`).join('\n'), loader: 'js' }))
    } }],
  })
  const output = fs.mkdtempSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixture-unit-module-'))
  try {
    const file = path.join(output, 'module.mjs')
    fs.writeFileSync(file, outputFiles[0].text)
    return await import(pathToFileURL(file).href)
  } finally { fs.rmSync(output, { recursive: true, force: true }) }
}

const surface = 'http://today-desktop.localhost'
const local = { enabled: true, apiOrigin: 'http://127.0.0.1:19001', authOrigin: 'http://127.0.0.1:19002' }

import { test } from 'node:test'
import { resolveDesktopLocalMode, applyDesktopLocalProfiles, localProfileName } from '../../desktop/src/consts/local-mode.mjs'
import { parseLocalCredentials, parseLocalAuthResponse, assertSupportedLocalAuthSchema, LOCAL_AUTH_REQUEST_SCHEMA, LOCAL_AUTH_OPERATION } from '../../desktop/packages/platform-interface/local-auth-contract.mjs'

test('local mode is explicit, disabled profiles remain unchanged', () => {
  const profiles = { prod: { apiBaseUrl: 'https://api.example.test', authBaseUrl: 'https://auth.example.test', webOrigin: 'https://example.test' } }
  assert.deepEqual(resolveDesktopLocalMode({}, {}), { enabled: false })
  assert.equal(applyDesktopLocalProfiles(profiles, { enabled: false }), profiles)
  const copy = JSON.stringify(profiles)
  const local = resolveDesktopLocalMode({ todayDesktopLocalMode: true }, {})
  const patched = applyDesktopLocalProfiles(profiles, local)
  assert.equal(patched.prod.apiBaseUrl, 'http://127.0.0.1:8787')
  assert.equal(patched.prod.authBaseUrl, 'http://127.0.0.1:8788')
  assert.equal(patched.prod.localAuthEnabled, true)
  assert.equal(JSON.stringify(profiles), copy)
})

test('local endpoints are paired exact HTTP loopback origins with explicit ports', () => {
  const env = { TODAY_DESKTOP_LOCAL_MODE: '1', TODAY_LOCAL_API_ORIGIN: 'http://127.0.0.1:19001', TODAY_LOCAL_AUTH_ORIGIN: 'http://localhost:19002' }
  assert.equal(resolveDesktopLocalMode({}, env).authOrigin, env.TODAY_LOCAL_AUTH_ORIGIN)
  for (const bad of ['https://evil.example:19001', 'http://127.0.0.1.evil.test:19001', 'http://user@127.0.0.1:19001', 'http://127.0.0.1:19001/x', 'http://127.0.0.1:19001/?x=1', 'http://127.0.0.1:19001/#x', 'http://127.0.0.1']) {
    assert.throws(() => resolveDesktopLocalMode({}, { ...env, TODAY_LOCAL_API_ORIGIN: bad }))
  }
  assert.throws(() => resolveDesktopLocalMode({}, { ...env, TODAY_LOCAL_AUTH_ORIGIN: undefined }))
  assert.throws(() => resolveDesktopLocalMode({}, { ...env, TODAY_DESKTOP_LOCAL_MODE: '0' }))
  assert.throws(() => resolveDesktopLocalMode({}, { TODAY_DESKTOP_LOCAL_MODE: 'yes' }))
})

test('local profiles are distinct per project and never use Today CN profile name', () => {
  assert.match(localProfileName('D:/project-one/desktop/dev-runtime/resources/app'), /^Jarvis Agent Local-[a-f0-9]{12}$/)
  assert.notEqual(localProfileName('D:/project-one'), localProfileName('D:/project-two'))
  assert.equal(localProfileName('D:/project-one'), localProfileName('D:/project-one'))
})

test('credentials follow authoritative username/password contract without changing password bytes', () => {
  assert.equal(LOCAL_AUTH_OPERATION.path, '/api/auth/sign-in/username')
  assert.deepEqual(LOCAL_AUTH_REQUEST_SCHEMA.required, ['username', 'password'])
  const password = '  synthetic password + punctuation!  '
  assert.deepEqual(parseLocalCredentials({ username: '  sample-user  ', password }), { username: 'sample-user', password })
  for (const value of [null, {}, { username: '', password: 'x' }, { username: '  ', password: 'x' }, { username: 'x', password: '' }, { username: 'x', password: 1 }, { username: 'x', password: 'x', extra: true }, { username: 'x'.repeat(129), password: 'x' }, { username: 'x', password: 'x'.repeat(4097) }]) assert.throws(() => parseLocalCredentials(value))
})

test('local login intercepts only its exact origin/routes and applies restrictive CSP', async () => {
  const options = { enabled: true, origin: surface, directory: path.join(desktop, 'src/pages/local-login') }
  const response = await localLoginResponse(new Request(`${surface}/login`), options)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /name="username"/)
  assert.match(html, /autocomplete="current-password"/)
  assert.doesNotMatch(html, /<script>/)
  assert.match(response.headers.get('content-security-policy'), /connect-src 'none'/)
  for (const url of [`${surface}/today`, `${surface}/build-info.json`, `${surface}/_next/file.js`, `${surface}/login/`, 'http://evil.test/login']) {
    assert.equal(await localLoginResponse(new Request(url), options), undefined)
  }
  assert.equal(await localLoginResponse(new Request(`${surface}/login`), { ...options, enabled: false }), undefined)
  assert.equal((await localLoginResponse(new Request(`${surface}/login`, { method: 'POST', body: 'not-a-password' }), options)).status, 405)
})

test('BFF and verified legacy API routing cannot become an arbitrary proxy or expose auth endpoints', () => {
  assert.equal(resolveLocalApiTarget(`${surface}/api/cloud/v1/users/me?q=x`, local, surface).url, `${local.apiOrigin}/v1/users/me?q=x`)
  assert.equal(resolveLocalApiTarget(`${surface}/api/cloud-cn/v1/home/cards`, local, surface).url, `${local.apiOrigin}/v1/home/cards`)
  assert.equal(resolveLocalApiTarget('https://api.example.test/v1/users/me', local, surface, ['https://api.example.test']).url, `${local.apiOrigin}/v1/users/me`)
  for (const url of [`${surface}/api/cloudish/v1/users/me`, `${surface}/today?url=https://evil.test`, 'https://api.example.test.evil.test/v1/users/me', 'https://evil.test/v1/users/me']) assert.equal(resolveLocalApiTarget(url, local, surface, ['https://api.example.test']), undefined)
  assert.equal(resolveLocalApiTarget(`${surface}/api/cloud/v1/users/me`, { enabled: false }, surface), undefined)
  assert.equal(resolveLocalApiTarget(`${surface}/api/cloud/api/auth/token`, local, surface).blocked, true)
  assert.equal(new URL(resolveLocalApiTarget(`${surface}/api/cloud//evil.test/x`, local, surface).url).origin, local.apiOrigin)
})

test('local API authority requires agreeing logical origin proof and rejects navigation', () => {
  const request = headers => new Request(`${surface}/api/cloud/v1/users/me`, { headers })
  assert.equal(hasLocalSurfaceContext(request({ origin: surface }), surface), true)
  assert.equal(hasLocalSurfaceContext(request({}), surface), false)
  assert.equal(hasLocalSurfaceContext(request({ origin: surface, referer: 'https://evil.test/' }), surface), false)
  assert.equal(hasLocalSurfaceContext(request({ origin: surface, 'sec-fetch-dest': 'document' }), surface), false)
})

test('HTTP/WS bearer destination gate is loopback-only, exact-port and explicit opt-in', async () => {
  const gate = await loadModule('src/app/modules/shell/modules/request-headers/utils.ts')
  assert.equal(gate.hasExactHttpsOrigin(`${local.apiOrigin}/v1/users/me`, local.apiOrigin), false)
  assert.equal(gate.hasExactHttpsOrigin(`${local.apiOrigin}/v1/users/me`, local.apiOrigin, true), true)
  assert.equal(gate.hasExactHttpsOrigin('http://127.0.0.1:19003/v1/users/me', local.apiOrigin, true), false)
  assert.equal(gate.hasExactHttpsOrigin('http://evil.test:19001/x', 'http://evil.test:19001', true), false)
  assert.equal(gate.hasExactSecureWebSocketOrigin('ws://127.0.0.1:19001/ws', local.apiOrigin, true), true)
  assert.equal(gate.hasExactSecureWebSocketOrigin('ws://127.0.0.1:19001/ws', local.apiOrigin), false)
})

test('utility runtime env is derived from the same local profile without changing prod surface', async () => {
  const { buildDesktopWebRuntimeEnvironment } = await loadModule('src/app/modules/web-runtime/utils.ts')
  const profile = applyDesktopLocalProfiles({ prod: { audience: 'https://audience.example.test', oauthClientId: 'synthetic-id' } }, local).prod
  const env = buildDesktopWebRuntimeEnvironment({ environment: 'prod' }, profile)
  assert.equal(env.APP_ENV, 'production')
  assert.equal(env.NEXT_PUBLIC_API_URL, local.apiOrigin)
  assert.equal(env.NEXT_PUBLIC_BETTER_AUTH_URL, local.authOrigin)
  assert.equal(env.NEXT_PUBLIC_OIDC_AUTHORITY, local.authOrigin)
  assert.equal(env.OIDC_INTERNAL_AUTHORITY, local.authOrigin)
  assert.equal(env.TODAY_DESKTOP_LOCAL_MODE, '1')
  assert.equal(env.NEXT_TELEMETRY_DISABLED, '1')
})

test('bridge method uses the shared strict schema and local password traffic is never snapshotted', async () => {
  const { interfaceDefinitions, schemaDefinitions } = await loadModule('packages/platform-interface/generated/bridge/utils/consts.ts')
  assert.equal(interfaceDefinitions.wei.modules.account.methods.verifyLocalCredentials.wireName, 'wei.account.verifyLocalCredentials')
  assert.deepEqual(schemaDefinitions.VerifyLocalCredentialsParams, LOCAL_AUTH_REQUEST_SCHEMA)
  const { createBridgeTrafficRecord } = await loadModule('packages/platform-interface/generated/bridge/node-adapter-peer/utils/rpc-traffic.ts')
  assert.equal(createBridgeTrafficRecord('WEI', 'incoming', '2026-12-04T00:00:00Z', { channel: 'wei.account.verifyLocalCredentials', arguments: [{ username: 'synthetic', password: 'synthetic-secret' }] }), undefined)
})

test('local credential client sends the exact username endpoint, preserves password and fails closed', async () => {
  const { AccountLocalCredentialsClient } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/local-credentials/index.ts', ['../../../configuration/index', '../../../http-client/index', '../auth-client/modules/session-client/modules/token/index'])
  const client = new AccountLocalCredentialsClient()
  client.config = { current: { localAuthEnabled: true, authBaseUrl: local.authOrigin } }
  let status = 200, sent, exchanges = 0
  client.http = {
    headers: async () => ({ 'content-type': 'application/json' }),
    request: async (_fetch, url, init) => { sent = { url: url.href, ...init }; return Response.json(status === 200 ? { token: 'synthetic-session', user: { id: 'user-1' } } : { code: 'INVALID_CREDENTIALS', message: 'not echoed' }, { status }) },
    readJson: response => response.json(),
    responseError: async response => ({ code: response.status === 429 ? 'RESOURCE_EXHAUSTED' : 'UNAVAILABLE', message: 'Account service unavailable' }),
  }
  client.token = { establish: async (_fetch, credential) => { exchanges++; assert.equal(credential, 'synthetic-session'); return { accessToken: 'synthetic-access' } } }
  const password = '  synthetic password!  '
  const result = await client.verify(() => {}, { username: ' sample-user ', password })
  assert.equal(sent.url, `${local.authOrigin}/api/auth/sign-in/username`)
  assert.equal(sent.method, 'POST')
  assert.equal(sent.redirect, 'error')
  assert.deepEqual(JSON.parse(sent.body), { username: 'sample-user', password })
  assert.equal(result.userId, 'user-1')
  for (status of [400, 401, 405, 429, 503]) await assert.rejects(() => client.verify(() => {}, { username: 'sample-user', password }))
  assert.equal(exchanges, 1)
  client.config.current.localAuthEnabled = false
  await assert.rejects(() => client.verify(() => {}, { username: 'sample-user', password }), error => error.code === 'UNSUPPORTED')
})

test('candidate flow verifies all identities, disposes sessions and revokes failed candidates', async () => {
  const { AccountCandidateFlow } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/login-candidate/index.ts', ['../../../configuration/index', '../auth-client/index', './modules/profile-client/index', '../isolated-session/index', '../revocation/index', '../local-credentials/index'])
  const flow = new AccountCandidateFlow()
  let disposed = 0, revoked = 0, responseId = 'user-1'
  const token = { source: 'better-auth-session', accessToken: 'synthetic-access', refreshCredential: 'synthetic-session', accessTokenExpiresAt: Date.now() + 60000 }
  flow.sessions = { create: async () => ({ fetch: () => {} }) }
  flow.localCredentials = { verify: async () => ({ token, userId: responseId }) }
  flow.auth = { readSessionIdentity: async () => ({ userId: 'user-1' }) }
  flow.profile = { readCurrentUser: async () => ({ id: 'user-1' }) }
  flow.config = { current: { environment: 'prod' } }
  flow.revocation = { dispose: async () => { disposed++ }, revokeOtpCandidate: async () => { revoked++ } }
  assert.equal((await flow.verifyLocalCredentials({ username: 'synthetic', password: 'synthetic' })).user.id, 'user-1')
  responseId = 'different-user'
  await assert.rejects(() => flow.verifyLocalCredentials({ username: 'synthetic', password: 'synthetic' }), error => error.code === 'CONFLICT')
  assert.equal(disposed, 2)
  assert.equal(revoked, 1)
})

test('existing login transaction never commits rejected authentication and propagates persistence failure', async () => {
  const stubs = ['../authenticator/index','../state/index','../settings/index','../configuration/index','../credential-store/index','../session-transition/index','../../../../../../base/logger/index']
  const { AccountLogin } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/login/index.ts', stubs)
  const login = new AccountLogin()
  let commits = 0, revoked = 0
  login.credentialStore = { assertAvailable() {} }
  login.state = { beginLogin: () => 1, finishLogin() {}, ownsLogin: () => true, mutate: async fn => fn() }
  login.logger = { info() {}, warn() {} }
  login.settings = { now: () => Date.now() }
  login.config = { current: { environment: 'prod' } }
  login.authenticator = { revoke: async () => { revoked++ } }
  login.transition = { commit: async () => { commits++; throw new Error('synthetic persistence failure') } }
  await assert.rejects(() => login.signIn(async () => { throw new Error('synthetic auth rejection') }))
  assert.equal(commits, 0)
  const candidate = { environment: 'prod', source: 'better-auth-session', accessToken: 'synthetic-access', refreshCredential: 'synthetic-session', accessTokenExpiresAt: Date.now() + 60000, user: { id: 'user-1' } }
  await assert.rejects(() => login.signIn(async () => candidate))
  assert.equal(commits, 1)
  assert.equal(revoked, 1)
})

test('local API forwarding strips renderer authority, preserves body and never follows redirects', async () => {
  const { forwardLocalApiRequest } = await loadModule('src/app/modules/local-api/index.mjs')
  let sent, requests = 0, redirect = false
  const auth = { accountId: 'user-1', environment: 'prod', sessionGeneration: 1, accessToken: 'node-owned-synthetic' }
  const context = { local, logicalOrigin: surface, account: { getFreshAuthContext: async () => auth, runtimeSnapshot: { apiBaseUrl: local.apiOrigin } }, appVersion: 'test', clientPlatform: 'windows-client', language: 'zh-CN', fetch: async (url, init) => {
    requests++; sent = { url, ...init }
    if (redirect) return new Response(null, { status: 302, headers: { location: 'https://evil.test/' } })
    return Response.json({ ok: true }, { headers: { 'set-cookie': 'secret=not-for-renderer', 'access-control-allow-origin': '*' } })
  } }
  const request = () => new Request(`${surface}/api/cloud/v1/test?q=one`, { method: 'POST', headers: { origin: surface, authorization: 'renderer-untrusted', cookie: 'ambient=untrusted', 'content-type': 'application/json', 'x-today-desktop-runtime-token': 'private-untrusted' }, body: JSON.stringify({ value: 1 }) })
  const response = await forwardLocalApiRequest(request(), context)
  assert.equal(sent.url, `${local.apiOrigin}/v1/test?q=one`)
  assert.equal(sent.headers.get('authorization'), 'Bearer node-owned-synthetic')
  assert.equal(sent.headers.has('cookie'), false)
  assert.equal(sent.headers.has('x-today-desktop-runtime-token'), false)
  assert.equal(await sent.body.text(), JSON.stringify({ value: 1 }))
  assert.equal(sent.redirect, 'manual')
  assert.equal(response.headers.has('set-cookie'), false)
  assert.equal(response.headers.get('access-control-allow-origin'), surface)
  redirect = true
  assert.equal((await forwardLocalApiRequest(request(), context)).status, 502)
  assert.equal(requests, 2)
  assert.equal((await forwardLocalApiRequest(new Request(`${surface}/api/cloud/v1/test`, { headers: { origin: 'https://evil.test' } }), context)).status, 403)
  assert.equal(requests, 2)
})

test('real Desktop configuration selects only a project-local profile before reading settings', async t => {
  const root = fs.mkdtempSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixture-local-profile-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ todayDesktopDefaultEnvironment: 'prod', todayDesktopReleaseRegion: 'cn', todayDesktopLocalMode: true }))
  const { DesktopConfiguration } = await loadModule('src/app/modules/configuration/index.ts', [], root)
  const paths = { appData: path.join(root, 'appData'), userData: path.join(root, 'before-selection') }
  const application = { isPackaged: true, getAppPath: () => root, getVersion: () => 'test', getPath: name => paths[name], setPath: (name, value) => { paths[name] = value }, setName() {}, setAppUserModelId() {}, enableSandbox() {}, commandLine: { hasSwitch: () => false, getSwitchValue: () => '', appendSwitch() {} } }
  const configuration = new DesktopConfiguration()
  configuration.options = { application, platform: 'win32', environment: {} }
  const current = configuration.prepare()
  assert.equal(current.localMode.enabled, true)
  assert.equal(path.dirname(paths.userData), paths.appData)
  assert.match(path.basename(paths.userData), /^Jarvis Agent Local-[a-f0-9]{12}$/)
  assert.equal(current.settingsPath, path.join(paths.userData, 'settings.json'))
  assert.equal(current.profileExists, false)
  assert.equal(configuration.accountConfig.prod.apiBaseUrl, 'http://127.0.0.1:8787')
  assert.equal(JSON.parse(fs.readFileSync(path.join(desktop, 'package.json'), 'utf8')).todayDesktopLocalMode, undefined)
})

test('local profile validation supports exact localhost cookies but refuses non-loopback opt-in profiles', async () => {
  const { resolveAccountAuthenticatorProfile } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/configuration/utils.ts')
  const base = { audience: 'https://audience.example.test', oauthClientId: 'synthetic-client', oauthRedirectUri: 'today-connector://auth/callback', webSessionMirrorOrigin: surface }
  const localProfile = applyDesktopLocalProfiles({ prod: base }, { enabled: true, apiOrigin: 'http://localhost:19001', authOrigin: 'http://localhost:19002' }).prod
  assert.equal(resolveAccountAuthenticatorProfile(localProfile, 'prod', 'windows-client').localAuthEnabled, true)
  assert.throws(() => resolveAccountAuthenticatorProfile({ ...localProfile, authBaseUrl: 'https://evil.example' }, 'prod', 'windows-client'))
  assert.throws(() => resolveAccountAuthenticatorProfile({ ...localProfile, authCookieDomains: ['evil.example'] }, 'prod', 'windows-client'))
})

test('original phone and six-digit verification rules remain strict', async () => {
  const { normalizePhoneNumber, normalizeEmailCode } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/utils.ts')
  assert.equal(normalizePhoneNumber('+12025550123'), '+12025550123')
  assert.equal(normalizeEmailCode('123456'), '123456')
  assert.throws(() => normalizePhoneNumber('sample-user'))
  assert.throws(() => normalizeEmailCode('ordinary password!'))
})

test('synthetic loopback HTTP login executes username/token/session/profile chain with no SMS', async t => {
  const { createServer } = await import('node:http')
  const password = '  synthetic arbitrary password!  '
  const credential = 'synthetic-opaque-session'
  const accessToken = `synthetic.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.synthetic`
  const paths = [], bodies = []
  const server = createServer(async (req, res) => {
    paths.push(req.url)
    let raw = ''
    for await (const part of req) raw += part
    const send = (status, value, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(value)) }
    if (req.url === '/api/auth/sign-in/username') {
      const body = JSON.parse(raw); bodies.push(body)
      if (body.username !== 'sample-user' || body.password !== password) return send(401, { code: 'INVALID_CREDENTIALS', message: 'Invalid local credentials' })
      return send(200, { token: credential, user: { id: 'user-1' } }, { 'set-cookie': `better-auth.session_token=${credential}; Path=/; HttpOnly` })
    }
    if (req.url === '/api/auth/token' && req.headers.authorization === `Bearer ${credential}`) return send(200, { token: accessToken, expiresIn: 3600 })
    if (req.url === '/api/auth/get-session' && req.headers.cookie === `better-auth.session_token=${credential}`) return send(200, { user: { id: 'user-1' } })
    if (req.url === '/v1/users/me' && req.headers.authorization === `Bearer ${accessToken}`) return send(200, { id: 'user-1', account: { identifier: 'sample-user' }, profile: { preferredName: 'Synthetic' } })
    return send(401, { code: 'UNAUTHORIZED', message: 'Authentication required' })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }))
  const origin = `http://127.0.0.1:${server.address().port}`
  const config = { current: { localAuthEnabled: true, authBaseUrl: origin, apiBaseUrl: origin, environment: 'prod' } }
  const http = {
    headers: async (options = {}) => ({ ...(options.contentType ? { 'content-type': options.contentType } : {}), ...(options.bearerToken ? { authorization: `Bearer ${options.bearerToken}` } : {}) }),
    request: (fetcher, input, init) => fetcher(input, init),
    readJson: response => response.json(),
    responseError: async () => ({ code: 'AUTH_REQUIRED', message: 'Synthetic auth failure' }),
  }
  const localPath = 'packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/local-credentials/index.ts'
  const { AccountLocalCredentialsClient } = await loadModule(localPath, ['../../../configuration/index', '../../../http-client/index', '../auth-client/modules/session-client/modules/token/index'])
  const { AccountSessionTokenClient } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/auth-client/modules/session-client/modules/token/index.ts', ['../../../../../../../configuration/index', '../../../../../../../http-client/index'])
  const { AccountSessionIdentityClient } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/auth-client/modules/session-client/modules/identity/index.ts', ['../../../../../../../configuration/index', '../../../../../../../http-client/index'])
  const { AccountProfileClient } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/login-candidate/modules/profile-client/index.ts', ['../../../../../configuration/index', '../../../../../http-client/index'])
  const { AccountCandidateFlow } = await loadModule('packages/client-node-adapter/src/aspects/sei/modules/account/modules/authenticator/modules/login-candidate/index.ts', ['../../../configuration/index', '../auth-client/index', './modules/profile-client/index', '../isolated-session/index', '../revocation/index', '../local-credentials/index'])
  const token = new AccountSessionTokenClient(); token.config = config; token.http = http
  const identity = new AccountSessionIdentityClient(); identity.config = config; identity.http = http
  const profile = new AccountProfileClient(); profile.config = config; profile.http = http
  const client = new AccountLocalCredentialsClient(); client.config = config; client.http = http; client.token = token
  const flow = new AccountCandidateFlow(); flow.config = config; flow.localCredentials = client; flow.profile = profile
  flow.sessions = { create: async () => {
    let cookie
    return { fetch: async (input, init = {}) => {
      const headers = new Headers(init.headers); if (cookie) headers.set('cookie', cookie)
      const response = await fetch(input, { ...init, headers })
      if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0]
      return response
    } }
  } }
  flow.auth = { readSessionIdentity: fetcher => identity.read(fetcher) }
  flow.revocation = { dispose: async () => {}, revokeOtpCandidate: async () => {} }
  await assert.rejects(() => flow.verifyLocalCredentials({ username: 'sample-user', password: 'wrong synthetic' }))
  const candidate = await flow.verifyLocalCredentials({ username: ' sample-user ', password })
  assert.equal(candidate.user.id, 'user-1')
  assert.equal(candidate.refreshCredential, credential)
  assert.equal(candidate.source, 'better-auth-session')
  assert.deepEqual(bodies[1], { username: 'sample-user', password })
  assert.deepEqual(paths.slice(1), ['/api/auth/sign-in/username', '/api/auth/token', '/api/auth/get-session', '/v1/users/me'])
  assert.equal(paths.some(value => value.includes('otp') || value.includes('phone-number')), false)
})

test('actual WEI dispatcher reaches the local credential service without method logging', async () => {
  const { AccountWebService } = await loadModule('packages/client-node-adapter/src/aspects/wei/modules/account/index.ts', ['../../../sei/modules/account/index'])
  const { InterfaceImplInvoker } = await loadModule('packages/platform-interface/generated/bridge/modules/interface-impl/index.ts')
  const { interfaceDefinitions } = await loadModule('packages/platform-interface/generated/bridge/utils/consts.ts')
  const { assertContractValue } = await loadModule('packages/platform-interface/generated/bridge/utils/runtime.ts')
  const params = { username: 'synthetic-user', password: 'synthetic secret!' }
  const web = new AccountWebService(), records = []
  let called = 0
  web.shell = { verifyLocalCredentials: async value => { called++; assert.deepEqual(value, params) } }
  web.rpcCallReporter = { recordMethod: event => records.push(event) }
  const definition = interfaceDefinitions.wei.modules.account.methods.verifyLocalCredentials
  assertContractValue(definition.paramsSchema, params)
  assert.equal(await new InterfaceImplInvoker().invoke({ account: web }, 'account', 'verifyLocalCredentials', definition, params), null)
  web.shell.verifyLocalCredentials = async () => { throw new Error('synthetic auth error') }
  await assert.rejects(() => new InterfaceImplInvoker().invoke({ account: web }, 'account', 'verifyLocalCredentials', definition, params))
  assert.equal(called, 1)
  assert.deepEqual(records, [])
})

test('Unicode codepoint limits agree across local parser, bridge schema and form markup', async () => {
  const params = { username: '😀'.repeat(128), password: '🔐'.repeat(4096) }
  assert.deepEqual(parseLocalCredentials(params), params)
  const { assertContractValue } = await loadModule('packages/platform-interface/generated/bridge/utils/runtime.ts')
  assert.doesNotThrow(() => assertContractValue('wei.account.verifyLocalCredentials.params', params))
  assert.throws(() => parseLocalCredentials({ ...params, username: params.username + '😀' }))
  assert.throws(() => parseLocalCredentials({ ...params, password: params.password + '🔐' }))
  const html = fs.readFileSync(path.join(desktop, 'src/pages/local-login/index.html'), 'utf8')
  assert.doesNotMatch(html, /maxlength=/i)
})

test('new local schema keywords cannot silently bypass validation', () => {
  assert.throws(() => assertSupportedLocalAuthSchema({ type: 'string', pattern: '^x$' }), /Unsupported/)
  assert.throws(() => assertSupportedLocalAuthSchema({ type: 'object', properties: { password: { type: 'string', format: 'password' } } }), /Unsupported/)
  assert.throws(() => assertSupportedLocalAuthSchema({ type: 'array' }), /Unsupported/)
})

test('compressed loopback API responses discard encoded-body headers after Node decompression', async t => {
  const { createServer } = await import('node:http')
  const { gzipSync } = await import('node:zlib')
  const encoded = gzipSync(JSON.stringify({ ok: true, value: 'synthetic unicode 😀' }))
  const server = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip', 'content-length': String(encoded.length) }); res.end(encoded) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }))
  const origin = `http://127.0.0.1:${server.address().port}`
  const { forwardLocalApiRequest } = await loadModule('src/app/modules/local-api/index.mjs')
  const identity = { accountId: 'user-1', environment: 'prod', sessionGeneration: 1, accessToken: 'synthetic-access' }
  const response = await forwardLocalApiRequest(new Request(`${surface}/api/cloud/v1/test`, { headers: { origin: surface } }), {
    local: { enabled: true, apiOrigin: origin }, logicalOrigin: surface,
    account: { getFreshAuthContext: async () => identity, runtimeSnapshot: { apiBaseUrl: origin } },
    appVersion: 'test', clientPlatform: 'windows-client', language: 'zh-CN'
  })
  assert.equal(response.headers.has('content-encoding'), false)
  assert.equal(response.headers.has('content-length'), false)
  assert.deepEqual(await response.json(), { ok: true, value: 'synthetic unicode 😀' })
})

test('auth success must contain bounded session credential and user id, with no extra root fields', () => {
  assert.equal(parseLocalAuthResponse({ token: 'synthetic-session', user: { id: 'user-1', name: 'Synthetic' } }).user.id, 'user-1')
  for (const value of [null, { token: 'x' }, { token: '', user: { id: 'u' } }, { token: 'x', user: { id: '' } }, { token: 'x', user: { id: 'u' }, extra: true }, { token: 'x'.repeat(16385), user: { id: 'u' } }]) assert.throws(() => parseLocalAuthResponse(value))
})
