import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
const resources = new Map([
  ['/login', ['index.html', 'text/html; charset=utf-8']],
  ['/__jarvis-local-login/login.js', ['login.js', 'text/javascript; charset=utf-8']],
  ['/__jarvis-local-login/style.css', ['style.css', 'text/css; charset=utf-8']],
])
export async function localLoginResponse(request, { enabled, origin, directory }) {
  const url = new URL(request.url)
  if (!enabled || url.origin !== origin || !resources.has(url.pathname)) return undefined
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } })
  const [file, type] = resources.get(url.pathname)
  try {
    const body = await readFile(join(directory, file))
    return new Response(request.method === 'HEAD' ? null : body, { headers: {
      'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'referrer-policy': 'same-origin',
    } })
  } catch {
    return new Response('The local login page is unavailable. Rebuild the desktop runtime.', { status: 503 })
  }
}
