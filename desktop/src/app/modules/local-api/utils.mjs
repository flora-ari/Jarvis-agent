// Exact, opt-in request routing. No destination is ever read from query parameters.
export function resolveLocalApiTarget(value, local, logicalOrigin, legacyApiOrigins = []) {
  if (!local.enabled) return undefined
  const url = new URL(value)
  if (url.username || url.password) return undefined
  let pathname
  if (url.origin === logicalOrigin) {
    for (const prefix of ['/api/cloud-cn', '/api/cloud']) {
      if (url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)) {
        pathname = url.pathname.slice(prefix.length) || '/'
        break
      }
    }
  } else if (url.origin === local.apiOrigin || legacyApiOrigins.includes(url.origin)) {
    pathname = url.pathname
  }
  if (pathname === undefined) return undefined
  if (pathname === '/api/auth' || pathname.startsWith('/api/auth/')) return { blocked: true }
  const target = new URL(local.apiOrigin)
  target.pathname = pathname
  target.search = url.search
  return { url: target.href }
}
export function hasLocalSurfaceContext(request, logicalOrigin) {
  let evidence = false
  for (const value of [request.headers.get('origin'), request.headers.get('referer'), request.referrer && request.referrer !== 'about:client' ? request.referrer : undefined]) {
    if (!value) continue
    evidence = true
    try { if (new URL(value).origin !== logicalOrigin) return false } catch { return false }
  }
  const destination = request.headers.get('sec-fetch-dest')
  if (destination === 'document' || destination === 'iframe') return false
  return evidence
}
export function localApiResponseHeaders(responseHeaders, logicalOrigin) {
  const headers = new Headers(responseHeaders)
  for (const name of ['set-cookie', 'access-control-allow-origin', 'access-control-allow-credentials', 'access-control-expose-headers', 'location', 'content-length', 'transfer-encoding', 'connection', 'keep-alive', 'trailer', 'upgrade']) headers.delete(name)
  const encodings = (headers.get('content-encoding') ?? '').split(',').map(value => value.trim().toLowerCase()).filter(Boolean)
  if (encodings.length && encodings.every(value => ['gzip', 'x-gzip', 'deflate', 'x-deflate', 'br'].includes(value))) headers.delete('content-encoding')
  headers.set('access-control-allow-origin', logicalOrigin)
  headers.set('access-control-allow-credentials', 'true')
  headers.set('vary', 'Origin')
  headers.set('cache-control', 'no-store')
  return headers
}
