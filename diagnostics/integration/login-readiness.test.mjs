import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const source = fs.readFileSync(fileURLToPath(new URL('../../desktop/src/pages/local-login/login.js', import.meta.url)), 'utf8')
function setup(bridgeAvailable = true) {
  const ready = []
  const controls = {
    login: { addEventListener(name, listener) { this[name] = listener } },
    username: { value: '' }, password: { value: '', focus() {} },
    submit: { disabled: true }, status: { textContent: 'connecting' },
  }
  const api = {
    account: {
      verifyLocalCredentials: bridgeAvailable ? async () => { throw new Error('Not used by readiness test') } : undefined,
      async subscribe() {}, async getAccountSnapshot() { return { status: 'signed-out' } },
    },
    shell: { async reportReady(value) { ready.push(value.surface) } },
  }
  const context = {
    window: { __DesktopWebExtendedAPI: api },
    document: { visibilityState: 'hidden', getElementById(id) { return controls[id] } },
    // Chromium need not deliver these callbacks before the hidden native window is shown.
    requestAnimationFrame() {},
    location: { replace() { throw new Error('Signed-out readiness must not navigate') } },
  }
  vm.runInNewContext(source, context, { timeout: 1000 })
  return { ready, controls }
}

test('hidden login reports bridge readiness without waiting for animation frames', async () => {
  const { ready, controls } = setup()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(ready, ['login'])
  assert.equal(controls.submit.disabled, false)
  assert.equal(typeof controls.login.submit, 'function')
})

test('missing credential bridge remains disabled and never reports ready', async () => {
  const { ready, controls } = setup(false)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(ready, [])
  assert.equal(controls.submit.disabled, true)
  assert.match(controls.status.textContent, /尚未就绪/u)
})
