const base = (process.env.TODAY_BACKEND ?? 'http://127.0.0.1:8787').replace(/\/$/, '')

async function json(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { 'content-type': 'application/json', ...(options.headers ?? {}) } })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(data)}`)
  return data
}

const registration = await json(`${base}/bridge/wechat/register`, {
  method: 'POST',
  body: JSON.stringify({ name: 'Mock WeChat Bridge' }),
})
console.log('registered', registration.status)

setInterval(() => {
  json(`${base}/bridge/wechat/heartbeat`, {
    method: 'POST',
    headers: { authorization: `Bearer ${registration.token}` },
  }).catch((error) => console.error('heartbeat failed', error.message))
}, 30000)

const result = await json(`${base}/bridge/wechat/inbound`, {
  method: 'POST',
  headers: { authorization: `Bearer ${registration.token}` },
  body: JSON.stringify({ from: 'mock-wxid', fromName: '测试好友', text: '你好，用一句话介绍你自己' }),
})
console.log('reply:', result.reply)
