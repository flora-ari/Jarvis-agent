// Explicit local-only configuration shared by Main and its security gates.
import { createHash } from 'node:crypto'
import path from 'node:path'

export const isLoopbackHostname = hostname => ['127.0.0.1', 'localhost', '[::1]'].includes(hostname)
export function parseLocalOrigin(value, name = 'Local origin') {
  let url
  try { url = new URL(value) } catch { throw new Error(`${name} must be an HTTP loopback origin with an explicit port`) }
  if (url.protocol !== 'http:' || !isLoopbackHostname(url.hostname) || !url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`${name} must be an HTTP loopback origin with an explicit port`)
  }
  return url.origin
}
export function resolveDesktopLocalMode(metadata = {}, environment = {}) {
  const flag = environment.TODAY_DESKTOP_LOCAL_MODE
  if (flag !== undefined && flag !== '0' && flag !== '1') throw new Error('TODAY_DESKTOP_LOCAL_MODE must be 0 or 1')
  const enabled = flag === undefined ? metadata.todayDesktopLocalMode === true : flag === '1'
  const api = environment.TODAY_LOCAL_API_ORIGIN
  const auth = environment.TODAY_LOCAL_AUTH_ORIGIN
  if ((api !== undefined || auth !== undefined) && (!enabled || !api || !auth)) {
    throw new Error('Local API and Auth origins must be configured together with local mode enabled')
  }
  if (!enabled) return Object.freeze({ enabled: false })
  return Object.freeze({
    enabled: true,
    apiOrigin: parseLocalOrigin(api ?? 'http://127.0.0.1:8787', 'TODAY_LOCAL_API_ORIGIN'),
    authOrigin: parseLocalOrigin(auth ?? 'http://127.0.0.1:8788', 'TODAY_LOCAL_AUTH_ORIGIN'),
  })
}
export function applyDesktopLocalProfiles(profiles, local) {
  if (!local.enabled) return profiles
  return Object.fromEntries(Object.entries(profiles).map(([environment, profile]) => [environment, {
    ...profile,
    apiBaseUrl: local.apiOrigin,
    authBaseUrl: local.authOrigin,
    webOrigin: local.apiOrigin,
    authCookieDomains: [...new Set([new URL(local.apiOrigin).hostname, new URL(local.authOrigin).hostname])],
    localAuthEnabled: true,
    // The server's JWT audience is a token contract, not a network destination.
  }]))
}
export function localProfileName(appPath) {
  const resolved = path.resolve(appPath)
  return `Jarvis Agent Local-${createHash('sha256').update(process.platform === 'win32' ? resolved.toLowerCase() : resolved).digest('hex').slice(0, 12)}`
}
