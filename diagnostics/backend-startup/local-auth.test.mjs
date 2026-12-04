// Contract-driven offline integration tests: never load real .env or server/data.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
import path from 'node:path'
import { startIsolatedBackend } from './backend-fixture.mjs'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const contract = JSON.parse(fs.readFileSync(path.join(repo, 'contracts/local-auth.schema.json'), 'utf8'))
const operation = contract['x-operation']
const route = operation.path
const local = { LOCAL_ACCOUNT: 'Team One', LOCAL_PASSWORD: ' test-password-🙂 ' }

// Closed subset validator: fail on unsupported executable schema keywords.
function assertSchema(value, reference) {
  assert.match(reference, /^#\/\$defs\/[A-Za-z]+$/u)
  const schema = contract.$defs[reference.split('/').at(-1)]
  assert.ok(schema, 'local contract definition exists')
  function check(actual, rule, location) {
    const supported = new Set(['type', 'required', 'additionalProperties', 'properties', 'minLength', 'maxLength', 'enum', 'description'])
    for (const keyword of Object.keys(rule)) assert.ok(supported.has(keyword), `unimplemented schema keyword: ${keyword}`)
    if (rule.type === 'object') {
      assert.ok(actual !== null && typeof actual === 'object' && !Array.isArray(actual), `${location} must be object`)
      for (const name of rule.required ?? []) assert.ok(Object.hasOwn(actual, name), `${location}.${name} required`)
      for (const [name, child] of Object.entries(actual)) {
        if (rule.properties?.[name]) check(child, rule.properties[name], `${location}.${name}`)
        else if (rule.additionalProperties === false) assert.fail(`${location} contains undocumented field ${name}`)
      }
    } else if (rule.type === 'string') {
      assert.equal(typeof actual, 'string', `${location} must be string`)
      const length = [...actual].length
      if (rule.minLength !== undefined) assert.ok(length >= rule.minLength, `${location} too short`)
      if (rule.maxLength !== undefined) assert.ok(length <= rule.maxLength, `${location} too long`)
    } else if (rule.type !== undefined) assert.fail(`unimplemented schema type: ${rule.type}`)
    if (rule.enum) assert.ok(rule.enum.includes(actual), `${location} contains undocumented enum`)
  }
  check(value, schema, '$')
}
async function withFixture(extraEnv, run, initialSessions = [], initialSessionProofs = []) {
  const fixture = await startIsolatedBackend({
    username: extraEnv.LOCAL_ACCOUNT,
    password: extraEnv.LOCAL_PASSWORD,
    requireAuth: extraEnv.REQUIRE_AUTH === 'true',
    loginCode: extraEnv.LOGIN_CODE,
    cookieSecure: extraEnv.COOKIE_SECURE === 'true',
    jwtSecret: extraEnv.LOCAL_JWT_SECRET,
    initialSessions,
    initialSessionProofs,
  })
  try {
    await run(fixture)
    await fixture.assertNoExternalRequests()
    assert.equal(fixture.stderr, '', 'server emitted unexpected exception')
  } finally { await fixture.stop() }
}
function expectError(result, status) {
  assert.equal(result.status, status)
  assertSchema(result.body, '#/$defs/error')
  assert.equal(result.body.code, operation.errors[String(status)])
  assert.equal(result.headers.get('set-cookie'), null, 'errors must not establish sessions')
}
function bearer(token) { return { headers: { authorization: `Bearer ${token}` } } }
function expectUnauthenticated(result) {
  assert.equal(result.status, 401)
  assert.equal(result.body.error, 'unauthorized')
  assert.equal(result.headers.get('set-cookie'), null)
}

test('configured local account rejects anonymous session/token issuance even on allowed loopback IP', async () => {
  await withFixture(local, async f => {
    expectUnauthenticated(await f.request('/api/auth/get-session'))
    expectUnauthenticated(await f.request('/api/auth/token'))
    expectUnauthenticated(await f.request('/api/auth/get-session', { headers: { cookie: 'better-auth.session_token=%ZZ' } }))
    assert.equal(f.sessions().length, 0)
  })
})
test('username route rejects non-POST with documented error and preserves CORS preflight', async () => {
  await withFixture(local, async f => {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const result = await f.request(route, { method })
      expectError(result, 405)
      assert.equal(result.headers.get('allow'), 'POST')
    }
    assert.equal((await f.request(route, { method: 'OPTIONS', headers: { origin: 'http://today-desktop.localhost' } })).status, 204)
    assert.equal(f.sessions().length, 0)
  })
})
test('username request validation follows schema and rejects whitespace-only names without coercion', async () => {
  await withFixture(local, async f => {
    const invalid = [null, [], {}, { username: 123, password: 'x' }, { username: 'Team One', password: 123 }, { username: ' ', password: 'x' }, { username: '', password: 'x' }, { username: 'x', password: '' }, { username: 'x'.repeat(129), password: 'x' }, { username: 'x', password: 'x'.repeat(4097) }, { username: 'Team One', password: local.LOCAL_PASSWORD, extra: true }]
    for (const body of invalid) expectError(await f.login(body), 400)
    expectError(await f.request(route, { method: 'POST', body: '{broken', headers: { 'content-type': 'application/json' } }), 400)
    assert.equal(f.sessions().length, 0)
  })
})
test('username login preserves internal characters, case and every password character; LOGIN_CODE is not a substitute', async () => {
  await withFixture({ ...local, LOGIN_CODE: 'synthetic-code-only' }, async f => {
    for (const body of [{ username: 'team one', password: local.LOCAL_PASSWORD }, { username: 'TeamOne', password: local.LOCAL_PASSWORD }, { username: '+86Team One', password: local.LOCAL_PASSWORD }, { username: 'Team One', password: local.LOCAL_PASSWORD.trim() }, { username: 'wrong-account', password: 'synthetic-code-only' }]) expectError(await f.login(body), 401)
    assert.equal(f.sessions().length, 0)
  })
})
test('successful username contract establishes opaque cookie, JWT, matching identity, and revocable refresh session', async () => {
  await withFixture({ ...local, REQUIRE_AUTH: 'true' }, async f => {
    const request = { username: ' \tTeam One\n', password: local.LOCAL_PASSWORD }
    assertSchema(request, operation.request)
    const login = await f.login(request)
    assert.equal(login.status, operation.successStatus)
    assertSchema(login.body, operation.response)
    const { token, user } = login.body
    assert.match(token, /^[A-Za-z0-9_-]{43}$/u)
    assert.notEqual(token.split('.').length, 3)
    const cookie = login.headers.get('set-cookie')
    assert.ok(cookie.startsWith(`better-auth.session_token=${encodeURIComponent(token)};`))
    for (const attr of ['Path=/', 'HttpOnly', 'Max-Age=2592000', 'SameSite=Lax']) assert.ok(cookie.includes(attr))
    assert.ok(!cookie.includes('Domain='))
    assert.equal(f.sessions().length, 1)
    const cookieHeader = { headers: { cookie: cookie.split(';')[0] } }
    const identity = await f.request('/api/auth/get-session', cookieHeader)
    assert.equal(identity.status, 200)
    assert.equal(identity.body.user.id, user.id)
    assert.equal(identity.body.session.token, token)
    assert.equal(identity.body.session.userId, user.id)
    assert.equal(new Date(identity.body.session.expiresAt).getTime(), f.sessions()[0][1])
    assert.equal((await f.request('/api/auth/get-session', bearer(token))).body.session.token, token)
    const jwt = await f.request('/api/auth/token', bearer(token))
    assert.equal(jwt.status, 200)
    assert.equal(jwt.body.expiresIn, 86400)
    assert.equal(jwt.headers.get('set-cookie'), null)
    const claims = JSON.parse(Buffer.from(jwt.body.token.split('.')[1], 'base64url').toString('utf8'))
    assert.equal(claims.sub, user.id)
    assert.equal(claims.exp - claims.iat, 86400)
    assert.equal(claims.iss, 'local-auth')
    assert.equal(claims.aud, 'https://api.todayai.cn')
    assert.equal((await f.request('/api/auth/token', cookieHeader)).status, 200)
    const profile = await f.request('/v1/users/me', bearer(jwt.body.token), true)
    assert.equal(profile.status, 200)
    assert.equal(profile.body.id, user.id)
    expectUnauthenticated(await f.request('/api/auth/token', bearer(jwt.body.token)))
    expectUnauthenticated(await f.request('/api/auth/get-session', bearer(jwt.body.token)))
    assert.equal(f.sessions().length, 1, 'identity/exchange must not mint another session')
    const logs = fs.readFileSync(path.join(f.dir, 'requests.log'), 'utf8')
    assert.ok(!logs.includes(local.LOCAL_PASSWORD) && !logs.includes(token) && !logs.includes(jwt.body.token), 'credentials must not be logged')
    const logout = await f.request('/api/auth/sign-out', { method: 'POST', body: '{}', ...bearer(token) })
    assert.equal(logout.status, 200)
    assert.deepEqual(logout.body, { success: true })
    assert.ok(logout.headers.get('set-cookie').includes('Max-Age=0'))
    expectUnauthenticated(await f.request('/api/auth/token', bearer(token)))
    expectUnauthenticated(await f.request('/api/auth/get-session', cookieHeader))
    assert.equal(f.sessions().length, 0)
  })
})
test('secure cookie mode retains established Secure/SameSite=None attributes', async () => {
  await withFixture({ ...local, COOKIE_SECURE: 'true' }, async f => {
    const result = await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD })
    assert.equal(result.status, 200)
    assertSchema(result.body, operation.response)
    assert.ok(result.headers.get('set-cookie').includes('; Secure; SameSite=None'))
  })
})
test('username and password schema length limits count Unicode characters, not UTF-16 units', async () => {
  const username = '🙂'.repeat(128), password = '🔐'.repeat(4096)
  await withFixture({ LOCAL_ACCOUNT: username, LOCAL_PASSWORD: password }, async f => {
    const body = { username, password }
    assertSchema(body, operation.request)
    const result = await f.login(body)
    assert.equal(result.status, 200)
    assertSchema(result.body, operation.response)
    expectError(await f.login({ username: username + '🙂', password }), 400)
    expectError(await f.login({ username, password: password + '🔐' }), 400)
  })
})
test('partial local configuration is fail-closed; new endpoint reports documented unconfigured error', async () => {
  for (const config of [{ LOCAL_ACCOUNT: 'synthetic-account' }, { LOCAL_PASSWORD: 'synthetic-password' }]) {
    await withFixture(config, async f => {
      expectUnauthenticated(await f.request('/api/auth/get-session'))
      expectUnauthenticated(await f.request('/api/auth/token'))
      expectError(await f.login({ username: 'synthetic-account', password: 'synthetic-password' }), 503)
      assert.equal(f.sessions().length, 0)
    })
  }
})
test('unconfigured development compatibility remains while username login requires both local settings', async () => {
  await withFixture({}, async f => {
    expectError(await f.login({ username: 'synthetic-account', password: 'synthetic-password' }), 503)
    const identity = await f.request('/api/auth/get-session')
    assert.equal(identity.status, 200)
    assert.ok(identity.body.session.token)
    assert.equal((await f.request('/api/auth/token')).status, 200)
  })
})
test('legacy LOGIN_CODE-only mode and phone route aliases remain compatible', async () => {
  await withFixture({ LOGIN_CODE: 'synthetic-legacy-code' }, async f => {
    expectUnauthenticated(await f.request('/api/auth/get-session'))
    expectUnauthenticated(await f.request('/api/auth/token'))
    expectError(await f.login({ username: 'synthetic-account', password: 'synthetic-legacy-code' }), 503)
    const legacy = await f.request('/api/auth/phone-number/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phoneNumber: 'legacy-name', code: 'synthetic-legacy-code' }) })
    assert.equal(legacy.status, 200)
    assert.equal((await f.request('/api/auth/token', bearer(legacy.body.token))).status, 200)
  })
  await withFixture(local, async f => {
    for (const legacyRoute of ['/api/auth/phone-number/verify', '/api/auth/sign-in/phone-number']) {
      const legacy = await f.request(legacyRoute, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ account: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD }) })
      assert.equal(legacy.status, 200)
      assert.equal((await f.request('/api/auth/token', bearer(legacy.body.token))).status, 200)
    }
  })
})
test('old stored credentials without current password proof are rejected without deleting original records', async () => {
  const saved = [['expired-synthetic', Date.now() - 1000], ['valid-synthetic', Date.now() + 60000]]
  await withFixture(local, async f => {
    for (const token of ['unknown-synthetic', 'expired-synthetic', 'valid-synthetic']) {
      expectUnauthenticated(await f.request('/api/auth/get-session', bearer(token)))
      expectUnauthenticated(await f.request('/api/auth/token', bearer(token)))
    }
    assert.deepEqual(f.sessions(), saved, 'proof migration must not delete or upgrade the old session file')
    assert.deepEqual(f.sessionProofs(), [])
  }, saved)
})
test('username failures reuse eight-attempt IP limiter and success resets that failure count', async () => {
  await withFixture(local, async f => {
    const wrong = { username: local.LOCAL_ACCOUNT, password: 'synthetic-wrong-password' }
    for (let i = 0; i < 3; i++) expectError(await f.login(wrong), 401)
    assert.equal((await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD })).status, 200)
    for (let i = 0; i < 8; i++) expectError(await f.login(wrong), 401)
    expectError(await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD }), 429)
    expectError(await f.request(route, { method: 'GET' }), 405)
    assert.equal(f.sessions().length, 1)
  })
})

test('each local password entrypoint limits the real socket peer despite rotating X-Real-IP', async () => {
  for (const entry of [route, '/api/auth/phone-number/verify', '/api/auth/sign-in/phone-number']) {
    await withFixture(local, async f => {
      const isUsername = entry === route
      for (let i = 0; i < 8; i++) {
        const body = isUsername ? { username: local.LOCAL_ACCOUNT, password: 'wrong-synthetic' } : { account: local.LOCAL_ACCOUNT, password: 'wrong-synthetic' }
        const result = await f.request(entry, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `198.51.100.${i + 1}` }, body: JSON.stringify(body) })
        assert.equal(result.status, isUsername ? 401 : 400)
      }
      const body = isUsername ? { username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD } : { account: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD }
      const denied = await f.request(entry, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.99' }, body: JSON.stringify(body) })
      assert.equal(denied.status, 429)
      assert.equal(denied.body.code, 'TOO_MANY_ATTEMPTS')
      assert.equal(f.sessions().length, 0)
    })
  }
})

test('username and both compatibility aliases share the same peer failure budget', async () => {
  await withFixture(local, async f => {
    const entries = [route, '/api/auth/phone-number/verify', '/api/auth/sign-in/phone-number']
    for (let i = 0; i < 8; i++) {
      const entry = entries[i % entries.length]
      const body = entry === route ? { username: local.LOCAL_ACCOUNT, password: 'wrong-synthetic' } : { account: local.LOCAL_ACCOUNT, password: 'wrong-synthetic' }
      const result = await f.request(entry, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': `192.0.2.${i + 1}` }, body: JSON.stringify(body) })
      assert.equal(result.status, entry === route ? 401 : 400)
    }
    const denied = await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD }, { headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.20' } })
    expectError(denied, 429)
  })
})

test('anonymous development sessions cannot upgrade after switching to configured local password mode', async () => {
  const secret = 'synthetic-migration-jwt-key-never-production'
  let saved, anonymousToken
  await withFixture({ LOCAL_JWT_SECRET: secret }, async f => {
    const anonymous = await f.request('/api/auth/get-session')
    assert.equal(anonymous.status, 200)
    anonymousToken = anonymous.body.session.token
    saved = f.sessions()
    assert.deepEqual(f.sessionProofs(), [], 'anonymous reads must never acquire password proof')
  })
  await withFixture({ ...local, LOCAL_JWT_SECRET: secret, REQUIRE_AUTH: 'true' }, async f => {
    expectUnauthenticated(await f.request('/api/auth/get-session', bearer(anonymousToken)))
    expectUnauthenticated(await f.request('/api/auth/token', bearer(anonymousToken)))
    assert.equal((await f.request('/v1/users/me', bearer(anonymousToken), true)).status, 401)
    assert.deepEqual(f.sessions(), saved, 'migration must preserve original session tuples')
    assert.deepEqual(f.sessionProofs(), [])
    const login = await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD })
    assert.equal(login.status, 200)
    assert.equal(f.sessions().length, saved.length + 1)
    assert.ok(f.sessions().some(([token]) => token === anonymousToken))
    assert.ok(!f.sessionProofs().some(([token]) => token === anonymousToken))
  }, saved)
})

test('password-session proof survives same-config restart but invalidates on account/password/code/key change', async () => {
  const secret = 'synthetic-stable-jwt-key-never-production'
  let saved, proofs, token
  await withFixture({ ...local, LOCAL_JWT_SECRET: secret }, async f => {
    const login = await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD })
    assert.equal(login.status, 200)
    token = login.body.token
    saved = f.sessions()
    proofs = f.sessionProofs()
    assert.equal(proofs.length, 1)
    assert.equal(proofs[0][0], token)
    const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(['local-password-session-v1', local.LOCAL_ACCOUNT, local.LOCAL_PASSWORD, ''])).digest('hex')
    assert.equal(proofs[0][1], expected, 'proof must be domain-separated keyed HMAC, not plaintext/password hash')
    const serialized = JSON.stringify(proofs)
    for (const value of [local.LOCAL_ACCOUNT, local.LOCAL_PASSWORD, secret]) assert.ok(!serialized.includes(value))
  })
  await withFixture({ ...local, LOCAL_JWT_SECRET: secret }, async f => {
    const session = await f.request('/api/auth/get-session', bearer(token))
    assert.equal(session.status, 200)
    assert.equal(session.body.session.token, token)
    assert.equal(Date.parse(session.body.session.expiresAt), saved[0][1])
    assert.equal((await f.request('/api/auth/token', bearer(token))).status, 200)
    assert.deepEqual(f.sessions(), saved)
    assert.deepEqual(f.sessionProofs(), proofs)
    await f.request('/api/auth/sign-out', { method: 'POST', ...bearer(token) })
    assert.deepEqual(f.sessionProofs(), [], 'logout must revoke persisted password proof')
  }, saved, proofs)
  for (const changes of [{ LOCAL_PASSWORD: 'changed-synthetic-password' }, { LOCAL_ACCOUNT: 'changed-synthetic-account' }, { LOGIN_CODE: 'changed-synthetic-code' }, { LOCAL_JWT_SECRET: 'changed-synthetic-jwt-key' }, { LOCAL_PASSWORD: undefined }]) {
    await withFixture({ ...local, LOCAL_JWT_SECRET: secret, ...changes }, async f => {
      expectUnauthenticated(await f.request('/api/auth/get-session', bearer(token)))
      expectUnauthenticated(await f.request('/api/auth/token', bearer(token)))
      assert.deepEqual(f.sessions(), saved, 'configuration changes must not delete previous session records')
      assert.deepEqual(f.sessionProofs(), proofs, 'stale proof is not silently rewritten into the new generation')
    }, saved, proofs)
  }
})

test('local phone aliases mark proof only after actual account/password verification, not LOGIN_CODE fallback', async () => {
  await withFixture({ ...local, LOGIN_CODE: 'synthetic-code-only' }, async f => {
    for (const entry of ['/api/auth/phone-number/verify', '/api/auth/sign-in/phone-number']) {
      const wrong = await f.request(entry, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ account: 'wrong-account', password: 'synthetic-code-only' }) })
      assert.equal(wrong.status, 400)
      assert.equal(wrong.body.code, 'INVALID_OTP')
      assert.equal(f.sessions().length, 0)
      const login = await f.request(entry, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ account: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD }) })
      assert.equal(login.status, 200)
      assert.ok(f.sessionProofs().some(([token]) => token === login.body.token))
      assert.equal((await f.request('/api/auth/token', bearer(login.body.token))).status, 200)
      await f.request('/api/auth/sign-out', { method: 'POST', ...bearer(login.body.token) })
      assert.deepEqual(f.sessionProofs(), [])
    }
  })
})

test('failed proof persistence preserves existing proof bytes and old sessions across restart', async () => {
  const secret = 'synthetic-proof-failure-jwt-key'
  let saved, proofs, token
  await withFixture({ ...local, LOCAL_JWT_SECRET: secret }, async f => {
    const login = await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD })
    assert.equal(login.status, 200)
    token = login.body.token
    saved = f.sessions()
    proofs = f.sessionProofs()
  })
  const f = await startIsolatedBackend({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD, jwtSecret: secret, initialSessions: saved, initialSessionProofs: proofs, failProofWrites: true })
  let afterSessions, afterProofs
  try {
    const file = path.join(f.dir, 'data/session-auth-generations.json')
    const before = fs.readFileSync(file)
    const failed = await f.login({ username: local.LOCAL_ACCOUNT, password: local.LOCAL_PASSWORD })
    assert.equal(failed.status, 500)
    assert.equal(failed.headers.get('set-cookie'), null, 'failed proof write must not issue credentials')
    assert.ok(fs.readFileSync(file).equals(before), 'failed proof write must preserve original proof bytes')
    assert.ok(JSON.stringify(f.sessions()) === JSON.stringify(saved), 'failed login must preserve original session tuples')
    assert.equal(fs.readdirSync(path.join(f.dir, 'data')).filter(name => name.startsWith('session-auth-generations.json.')).length, 0, 'failed atomic snapshot must be cleaned up')
    afterSessions = f.sessions()
    afterProofs = f.sessionProofs()
    assert.equal((await f.request('/api/auth/token', bearer(token))).status, 200)
    assert.match(f.stderr, /Unable to persist authenticated session/u)
    assert.ok(!f.stderr.includes(local.LOCAL_PASSWORD))
    await f.assertNoExternalRequests()
  } finally { await f.stop() }
  await withFixture({ ...local, LOCAL_JWT_SECRET: secret }, async restarted => {
    assert.equal((await restarted.request('/api/auth/token', bearer(token))).status, 200)
    assert.deepEqual(restarted.sessionProofs(), proofs)
  }, afterSessions, afterProofs)
})
