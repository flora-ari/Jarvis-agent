import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { WebSocket } from '../../server/node_modules/ws/wrapper.mjs'
import { startIsolatedBackend } from './backend-fixture.mjs'

function hello(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { handshakeTimeout: 3000 })
    const timer = setTimeout(() => { ws.terminate(); reject(new Error('fixture WS deadline exceeded')) }, 4000)
    ws.once('error', error => { clearTimeout(timer); reject(error) })
    ws.once('open', () => ws.send(JSON.stringify({ type: 'device.hello' })))
    ws.once('message', data => {
      clearTimeout(timer)
      try { assert.equal(JSON.parse(String(data)).type, 'cloud.hello_ack'); ws.close(); resolve() }
      catch (error) { ws.terminate(); reject(error) }
    })
  })
}

function unauthorizedSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { handshakeTimeout: 3000 })
    const timer = setTimeout(() => { ws.terminate(); reject(new Error('unauthenticated WS deadline exceeded')) }, 4000)
    const onError = error => { clearTimeout(timer); reject(error) }
    ws.once('error', onError)
    ws.once('open', () => { clearTimeout(timer); ws.terminate(); reject(new Error('unauthenticated WS unexpectedly opened')) })
    ws.once('unexpected-response', (_request, response) => {
      clearTimeout(timer)
      response.resume()
      ws.off('error', onError)
      ws.on('error', () => {})
      ws.terminate()
      try { assert.equal(response.statusCode, 401); resolve() } catch (error) { reject(error) }
    })
  })
}

test('exported fixture runs real username/JWT/API/WS routes and emits assets on its actual API origin', async () => {
  const credentials = { username: 'fixture-user', password: ' fixture-password ' }
  const fixture = await startIsolatedBackend({ ...credentials, requireAuth: true })
  try {
    assert.notEqual(new URL(fixture.apiOrigin).port, '8787')
    assert.notEqual(new URL(fixture.authOrigin).port, '8788')
    assert.equal((await fixture.request('/health', {}, true)).status, 200)
    assert.equal((await fixture.request('/api/auth/ok')).status, 200)
    assert.equal((await fixture.request('/api/auth/get-session')).status, 401)
    const login = await fixture.login(credentials)
    assert.equal(login.status, 200)
    const jwt = await fixture.request('/api/auth/token', { headers: { authorization: `Bearer ${login.body.token}` } })
    assert.equal(jwt.status, 200)
    const auth = { headers: { authorization: `Bearer ${jwt.body.token}` } }
    const profile = await fixture.request('/v1/users/me', auth, true)
    assert.equal(profile.status, 200)
    assert.equal(profile.body.id, login.body.user.id)
    const beforeBusiness = fixture.requestRecords().length
    const ticket = await fixture.request('/ws-ticket', { method: 'POST', ...auth }, true)
    assert.equal(ticket.status, 200)
    await hello(`${fixture.wsUrl}?ticket=${encodeURIComponent(ticket.body.ticket)}`)
    const view = await fixture.request('/v2/connectors/view?access_token=synthetic-query-marker', auth, true)
    assert.equal(view.status, 200)
    const localAssets = JSON.stringify(view.body).match(/http:\/\/127\.0\.0\.1:\d+\/assets\/[^"\\]*/gu) ?? []
    assert.ok(localAssets.length > 0, 'real response must include rewritten asset URLs')
    for (const url of localAssets) assert.equal(new URL(url).origin, fixture.apiOrigin, 'PUBLIC_BASE_URL must use the actual ephemeral API port')
    await assert.rejects(fixture.request('https://example.invalid'), TypeError)
    await fixture.assertNoExternalRequests()
    const records = fixture.requestRecords()
    for (const record of records) {
      assert.deepEqual(Object.keys(record), ['kind', 'method', 'path', 'status'])
      assert.ok(record.kind === 'api' || record.kind === 'auth')
      assert.ok(!record.path.includes('?') && !record.path.includes('#'))
    }
    assert.ok(records.some(r => r.kind === 'auth' && r.method === 'POST' && r.path === '/api/auth/sign-in/username' && r.status === 200))
    assert.ok(records.slice(beforeBusiness).some(r => r.kind === 'api' && r.method === 'GET' && r.path === '/v2/connectors/view' && r.status === 200))
    const projected = JSON.stringify(records)
    for (const value of [credentials.password, login.body.token, jwt.body.token, ticket.body.ticket, 'synthetic-query-marker']) assert.ok(!projected.includes(value), 'request projection must omit credentials and query values')
    assert.equal(fixture.stderr, '')
  } finally { await fixture.stop() }
  await fixture.stop()
  assert.equal(fs.existsSync(fixture.dir), false, 'stop removes only its temporary fixture')
  await assert.rejects(fetch(`${fixture.apiOrigin}/health`, { signal: AbortSignal.timeout(1000) }))
})

test('invalid fixture arguments fail before creating any backend process', async () => {
  await assert.rejects(startIsolatedBackend({ username: 123 }), TypeError)
  await assert.rejects(startIsolatedBackend({ requireAuth: 'true' }), TypeError)
  await assert.rejects(startIsolatedBackend({ initialSessions: [['bad', 'not-an-expiry']] }), TypeError)
})

test('unset auth flag defaults configured and partial local modes to protected API and WS', async () => {
  const credentials = { username: 'default-auth-user', password: ' synthetic-default-password ' }
  for (const settings of [credentials, { username: credentials.username }, { password: credentials.password }]) {
    const f = await startIsolatedBackend({ ...settings, requireAuth: null })
    try {
      assert.equal((await f.request('/health', {}, true)).status, 200)
      assert.equal((await f.request('/api/auth/ok')).status, 200)
      assert.equal((await f.request('/v1/users/me', {}, true)).status, 401)
      assert.equal((await f.request('/ws-ticket', { method: 'POST' }, true)).status, 401)
      await unauthorizedSocket(f.wsUrl)
      if (settings.username && settings.password) {
        const login = await f.login(credentials)
        assert.equal(login.status, 200)
        const jwt = await f.request('/api/auth/token', { headers: { authorization: `Bearer ${login.body.token}` } })
        assert.equal(jwt.status, 200)
        const auth = { headers: { authorization: `Bearer ${jwt.body.token}` } }
        const profile = await f.request('/v1/users/me', auth, true)
        assert.equal(profile.status, 200)
        assert.equal(profile.body.id, login.body.user.id)
        const ticket = await f.request('/ws-ticket', { method: 'POST', ...auth }, true)
        assert.equal(ticket.status, 200)
        await hello(`${f.wsUrl}?ticket=${encodeURIComponent(ticket.body.ticket)}`)
      }
      await f.assertNoExternalRequests()
      assert.equal(f.stderr, '')
    } finally { await f.stop() }
  }
})

test('explicit auth false keeps conscious development API/WS compatibility without anonymous credential issuance', async () => {
  const f = await startIsolatedBackend({ username: 'explicit-dev-user', password: 'synthetic-dev-password', requireAuth: false })
  try {
    assert.equal((await f.request('/v1/users/me', {}, true)).status, 200)
    await hello(f.wsUrl)
    assert.equal((await f.request('/api/auth/get-session')).status, 401)
    assert.equal((await f.request('/api/auth/token')).status, 401)
    await f.assertNoExternalRequests()
    assert.equal(f.stderr, '')
  } finally { await f.stop() }
})

test('unset auth flag preserves legacy unconfigured development API/WS defaults', async () => {
  const f = await startIsolatedBackend({ requireAuth: null })
  try {
    assert.equal((await f.request('/v1/users/me', {}, true)).status, 200)
    await hello(f.wsUrl)
    assert.equal((await f.request('/api/auth/get-session')).status, 200)
    assert.deepEqual(f.sessionProofs(), [])
    await f.assertNoExternalRequests()
    assert.equal(f.stderr, '')
  } finally { await f.stop() }
})
