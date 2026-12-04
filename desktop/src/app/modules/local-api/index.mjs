import { resolveLocalApiTarget, hasLocalSurfaceContext, localApiResponseHeaders } from './utils.mjs'
import { requestWithSessionBearer } from '../../../../packages/client-node-adapter/src/modules/session-bearer/request.ts'

export async function forwardLocalApiRequest(request, context) {
  const { local, logicalOrigin, legacyApiOrigins = [], account } = context
  const resolved = resolveLocalApiTarget(request.url, local, logicalOrigin, legacyApiOrigins)
  if (!resolved) return undefined
  const respond = (body, status, extra = {}) => new Response(body, { status, headers: localApiResponseHeaders(extra, logicalOrigin) })
  if (resolved.blocked || !hasLocalSurfaceContext(request, logicalOrigin)) return respond('Untrusted local API request', 403)
  if (request.method === 'OPTIONS') return respond(null, 204, {
    'access-control-allow-methods': 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': 'Content-Type, Authorization, X-App-Version, X-Client-Platform, X-Traffic-Lane',
  })
  const identity = await account.getFreshAuthContext()
  if (!identity) return respond('Local login required', 401)
  const headers = new Headers(request.headers)
  for (const name of [...headers.keys()]) {
    if (['authorization', 'cookie', 'host', 'origin', 'referer', 'x-traffic-lane'].includes(name.toLowerCase()) || name.toLowerCase().startsWith('x-today-desktop-')) headers.delete(name)
  }
  // Advertise only encodings decoded by Node's fetch transport.
  headers.set('accept-encoding', 'gzip, deflate, br')
  headers.set('X-App-Version', context.appVersion)
  headers.set('X-Client-Platform', context.clientPlatform)
  headers.set('Accept-Language', context.language)
  if (context.trafficLane) headers.set('X-Traffic-Lane', context.trafficLane)
  let body = request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body
  let replayable = body === undefined || body === null
  if (body && /^application\/(?:[^;]+\+)?json(?:;|$)/i.test(headers.get('content-type') ?? '')) {
    const reader = body.getReader(), chunks = []
    let length = 0
    try {
      while (true) {
        const part = await reader.read()
        if (part.done) break
        length += part.value.byteLength
        if (length > 8 * 1024 * 1024) { await reader.cancel(); return respond('Local JSON request is too large', 413) }
        chunks.push(part.value)
      }
    } finally { reader.releaseLock() }
    body = new Blob(chunks)
    replayable = true
  }
  try {
    const response = await requestWithSessionBearer(account, identity, async (token, retry) => {
      // Streaming uploads are sent once. Never silently replay a consumed stream.
      if (retry && !replayable) return new Response('Retry the upload after refreshing authentication', { status: 401 })
      const outgoing = new Headers(headers)
      outgoing.set('authorization', `Bearer ${token}`)
      return await (context.fetch ?? globalThis.fetch)(resolved.url, {
        method: request.method, headers: outgoing, body,
        ...(body && !replayable ? { duplex: 'half' } : {}),
        redirect: 'manual', credentials: 'omit', signal: request.signal,
      })
    }, {
      signal: request.signal,
      assertCurrent: () => {
        if (new URL(account.runtimeSnapshot.apiBaseUrl).origin !== local.apiOrigin) throw new Error('The local API origin changed')
      },
    })
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel()
      return respond('Local API redirects are not followed', 502)
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: localApiResponseHeaders(response.headers, logicalOrigin) })
  } catch {
    return respond('The local API request could not be completed', 502)
  }
}
