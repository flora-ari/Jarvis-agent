import http from 'node:http'

const backend = (process.env.TODAY_BACKEND ?? 'http://127.0.0.1:8787').replace(/\/$/, '')
const port = Number(process.env.BRIDGE_PORT ?? 8898)

async function json(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { 'content-type': 'application/json', ...(options.headers ?? {}) } })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(data)}`)
  return data
}

const registration = await json(`${backend}/bridge/wechat/register`, {
  method: 'POST',
  body: JSON.stringify({ name: process.env.BRIDGE_NAME ?? 'Local WeChat Adapter' }),
})

setInterval(() => {
  json(`${backend}/bridge/wechat/heartbeat`, {
    method: 'POST',
    headers: { authorization: `Bearer ${registration.token}` },
  }).catch((error) => console.error('[heartbeat]', error.message))
}, 30000)

const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/wechat/inbound') {
    res.writeHead(404, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ error: 'not found' }))
  }
  let raw = ''
  for await (const chunk of req) raw += chunk
  let body
  try { body = JSON.parse(raw) } catch {
    res.writeHead(400, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ error: 'invalid json' }))
  }
  try {
    const result = await json(`${backend}/bridge/wechat/inbound`, {
      method: 'POST',
      headers: { authorization: `Bearer ${registration.token}` },
      body: JSON.stringify(body),
    })
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ reply: result.reply }))
  } catch (error) {
    res.writeHead(502, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ error: String(error?.message ?? error) }))
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`[wechat-bridge] listening on http://127.0.0.1:${port}/wechat/inbound`)
})
