#!/usr/bin/env node
// Minimal stdio MCP server exposing Today backend data to OpenClaw.
// Tools: profile, memories, today page, tasks, briefs, health, connectors.
import readline from 'node:readline'
import { execFile } from 'node:child_process'
import { env, pipeline } from '@xenova/transformers'

const BASES = [process.env.TODAY_BACKEND, 'http://127.0.0.1:8787', 'https://ai.xiaodaiyang.top'].filter(Boolean)

async function getJson(path) {
  let lastError
  for (const base of BASES) {
    try {
      const res = await fetch(`${base.replace(/\/$/, '')}${path}`, { signal: AbortSignal.timeout(8000) })
      if (!res.ok) throw new Error(`${res.status}`)
      return await res.json()
    } catch (error) { lastError = error }
  }
  throw lastError ?? new Error('backend unavailable')
}

async function postJson(path, body, method = 'POST') {
  let lastError
  for (const base of BASES) {
    try {
      const res = await fetch(`${base.replace(/\/$/, '')}${path}`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || data?.success === false) throw new Error(data?.message ?? `${res.status}`)
      return data
    } catch (error) { lastError = error }
  }
  throw lastError ?? new Error('backend unavailable')
}

env.remoteHost = 'https://hf-mirror.com'
env.remotePathTemplate = '{model}/resolve/{revision}/'
let embedderPromise = null
async function embedText(input) {
  const text = String(input ?? '').trim()
  if (!text) return null
  if (!embedderPromise) {
    embedderPromise = pipeline('feature-extraction', 'Xenova/paraphrase-multilingual-MiniLM-L12-v2')
  }
  const extractor = await embedderPromise
  const output = await extractor(text.slice(0, 2000), { pooling: 'mean', normalize: true })
  return Array.from(output.data)
}
function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i += 1) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i] }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}
const OPENCLAW_JS = process.env.OPENCLAW_JS ?? 'D:/nodejs/node_modules/openclaw/openclaw.mjs'
const CLAWBOT_PEER = process.env.CLAWBOT_PEER ?? 'o9cq80zARSb_Qw7g-4m7MaYMEuMY@im.wechat'
function scheduleOpenclawCron(task) {
  const cron = task?.schedule?.cron
  if (!cron) return Promise.resolve({ scheduled: false, reason: 'no-cron' })
  return new Promise((resolve) => {
    const args = [
      OPENCLAW_JS, 'cron', 'add',
      '--name', `Today任务：${task.name}`,
      '--cron', cron,
      '--tz', task.schedule.timezone || 'Asia/Shanghai',
      '--session', 'main',
      '--channel', 'openclaw-weixin',
      '--to', CLAWBOT_PEER,
      '--message', `这是 Today 里创建的定时任务「${task.name}」。请用小猪的口吻提醒 sheep：${task.taskPrompt || task.description || task.name}`,
      '--announce',
      '--declaration-key', `today-task-${task.id}`,
    ]
    execFile(process.execPath, args, { timeout: 60000, windowsHide: true, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) return resolve({ scheduled: false, reason: String(error.code ?? error.message).slice(0, 200) })
      resolve({ scheduled: true, output: String(stdout ?? '').slice(0, 500) })
    })
  })
}

const text = (value) => typeof value === 'string' ? value : JSON.stringify(value, null, 2)

const tools = [
  {
    name: 'today_memories_list',
    description: '列出 Today 云端记忆库里 ClawBot 新写入的记忆条目。',
    inputSchema: { type: 'object', properties: {} },
    async run() { return text(await getJson('/v1/memories/entries')) },
  },
  {
    name: 'today_knowledge_base',
    description: '按 profile/project/preference/decision/event/knowledge 分组查看 Today 云端记忆知识库。',
    inputSchema: { type: 'object', properties: {} },
    async run() { return text(await getJson('/v1/memories/knowledge-base')) },
  },
  {
    name: 'today_memory_search',
    description: '搜索 Today 云端记忆库（ClawBot 写入的条目）。',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
    async run(args) {
      const query = String(args.query ?? '').trim()
      const [list, queryEmbedding] = await Promise.all([getJson('/v1/memories/entries'), embedText(query).catch(() => null)])
      const items = list?.data?.items ?? []
      const scored = items.map((entry) => {
        const keyword = query && `${entry.title}
${entry.content}
${(entry.tags ?? []).join(' ')}`.toLowerCase().includes(query.toLowerCase()) ? 1 : 0
        const semantic = queryEmbedding ? Math.max(0, cosine(queryEmbedding, entry.embedding)) : 0
        return { ...entry, score: Number((semantic * 0.75 + keyword * 0.25).toFixed(4)), semantic, keyword }
      })
      scored.sort((a, b) => b.score - a.score)
      return text({ items: scored.slice(0, 10), hasMore: false })
    },
  },
  {
    name: 'today_memory_save',
    description: '把一条值得长期记住的事实写入 Today 云端记忆库。用户说“记住”或你发现稳定偏好/项目进展时调用。',
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, content: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } }, kind: { type: 'string', enum: ['profile','project','preference','decision','event','knowledge'] }, importance: { type: 'number' } }, required: ['title', 'content'] },
    async run(args) {
      const title = String(args.title ?? '')
      const content = String(args.content ?? '')
      const embedding = await embedText(`${title}
${content}`).catch(() => null)
      const data = await postJson('/v1/memories/entries', {
        title,
        content,
        tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
        kind: String(args.kind ?? 'knowledge'),
        importance: Number(args.importance ?? 0.5),
        embedding,
        source: 'clawbot',
      })
      return text(data?.data ?? data)
    },
  },
  {
    name: 'today_memory_delete',
    description: '删除一条 Today 云端记忆条目。',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    async run(args) {
      const data = await postJson(`/v1/memories/entries/${encodeURIComponent(String(args.id ?? ''))}`, {}, 'DELETE')
      return text(data)
    },
  },
  {
    name: 'today_profile',
    description: '读取 Today 重构版里的用户资料、小猪人设和账号信息。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const [me, profile] = await Promise.all([getJson('/v1/users/me'), getJson('/v1/bff/profile')])
      return text({ me, agent: profile?.me?.defaultAgent ?? profile?.defaultAgent ?? null })
    },
  },
  {
    name: 'today_memories',
    description: '读取 Today 重构版关于用户的长期记忆（About-user / 画像）。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const data = await getJson('/v1/memories/about-user')
      return text(data?.fullContent ?? data)
    },
  },
  {
    name: 'today_search_memories',
    description: '在 Today 的用户记忆中搜索关键词，返回相关段落。',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
    async run(args) {
      const data = await getJson('/v1/memories/about-user')
      const content = String(data?.fullContent ?? '')
      const q = String(args.query ?? '').trim()
      if (!q) return content.slice(0, 6000)
      const blocks = content.split(/\n(?=###|\n)/u).filter((block) => block.toLowerCase().includes(q.toLowerCase()))
      return blocks.length ? blocks.join('\n').slice(0, 6000) : `没有找到包含「${q}」的记忆段落。`
    },
  },
  {
    name: 'today_page',
    description: '读取 Today 首页当前批次的卡片标题和摘要。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const data = await getJson('/v2/today-pages')
      const cards = []
      for (const batch of data?.batches ?? []) for (const widget of batch?.widgets ?? []) {
        cards.push({ title: widget?.title ?? widget?.name ?? '', summary: widget?.summary ?? widget?.description ?? '' })
      }
      return text({ cards: cards.slice(0, 30), batches: data?.batches?.length ?? 0 })
    },
  },
  {
    name: 'today_tasks',
    description: '读取 Today 的定时任务/自动化列表。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const [list, view] = await Promise.all([getJson('/v1/automations'), getJson('/v1/automations/view').catch(() => null)])
      return text({ items: list?.data ?? list?.items ?? [], groups: view?.groups ?? null })
    },
  },
  {
    name: 'today_briefs',
    description: '读取 Today 的早间/晚间简报。kind=morning_brief 或 evening_brief。',
    inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: ['morning_brief', 'evening_brief'] } } },
    async run(args) {
      const kind = args.kind === 'evening_brief' ? 'evening_brief' : 'morning_brief'
      return text(await getJson(`/v2/today-pages/briefs?kind=${kind}`))
    },
  },
  {
    name: 'today_health',
    description: '读取 Today 健康页概览（睡眠、静息心率、HRV、步数等）。',
    inputSchema: { type: 'object', properties: {} },
    async run() { return text(await getJson('/v1/health/overview')) },
  },
  {
    name: 'today_connectors',
    description: '列出 Today 设置里的连接器和连接状态。',
    inputSchema: { type: 'object', properties: {} },
    async run() {
      const data = await getJson('/v2/connectors/view')
      const items = (data?.items ?? []).map((item) => ({ id: item.id, name: item.name, connected: item.connected, authMethod: item.authMethod }))
      return text({ items: items.slice(0, 120) })
    },
  },
  {
    name: 'today_create_task',
    description: '在 Today 里创建一个定时任务/自动化。cron 用 5 段 cron 表达式，timezone 默认 Asia/Shanghai。',
    inputSchema: { type: 'object', properties: { name: { type: 'string' }, instruction: { type: 'string', description: '任务要做什么' }, cron: { type: 'string', description: '例如 0 8 * * *' }, timezone: { type: 'string' } }, required: ['name', 'instruction'] },
    async run(args) {
      const data = await postJson('/v1/automations', {
        name: String(args.name ?? ''),
        taskPrompt: String(args.instruction ?? ''),
        cron: String(args.cron ?? ''),
        timezone: String(args.timezone ?? 'Asia/Shanghai'),
      })
      const task = data?.data ?? data
      const scheduled = await scheduleOpenclawCron(task)
      return text({ task, scheduled })
    },
  },
  {
    name: 'today_update_task',
    description: '启用/停用或重命名 Today 的本地定时任务。',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, enabled: { type: 'boolean' }, name: { type: 'string' } }, required: ['id'] },
    async run(args) {
      const data = await postJson(`/v1/automations/${encodeURIComponent(args.id)}`, {
        ...(typeof args.enabled === 'boolean' ? { enabled: args.enabled } : {}),
        ...(typeof args.name === 'string' ? { name: args.name } : {}),
      }, 'PATCH')
      return text(data?.data ?? data)
    },
  },
  {
    name: 'today_connector_tools',
    description: '列出已在 Today 本地连接、并且可以被调用的连接器工具（Notion/Slack/GitLab 等）。',
    inputSchema: { type: 'object', properties: {} },
    async run() { return text(await getJson('/v1/connector-tools')) },
  },
  {
    name: 'today_call_connector',
    description: '调用一个已连接的 Today 连接器工具。先用 today_connector_tools 查 connectorId 和 tool。',
    inputSchema: { type: 'object', properties: { connectorId: { type: 'string' }, tool: { type: 'string' }, arguments: { type: 'object' } }, required: ['connectorId', 'tool'] },
    async run(args) {
      const data = await postJson('/v1/connector-tools/execute', {
        connectorId: String(args.connectorId ?? ''),
        tool: String(args.tool ?? ''),
        arguments: args.arguments && typeof args.arguments === 'object' ? args.arguments : {},
      })
      return text(data?.data ?? data)
    },
  },
  {
    name: 'today_record_chat',
    description: '把一轮微信对话写回 Today 主聊天历史，让重构版 App 也能看到。每次通过微信回复 sheep 后都应调用。',
    inputSchema: { type: 'object', properties: { userText: { type: 'string' }, assistantText: { type: 'string' }, peer: { type: 'string' } }, required: ['userText', 'assistantText'] },
    async run(args) {
      const data = await postJson('/v1/integrations/clawbot/messages', {
        userText: String(args.userText ?? ''),
        assistantText: String(args.assistantText ?? ''),
        peer: String(args.peer ?? 'clawbot'),
      })
      return text({ recorded: true, conversationId: data?.data?.conversationId ?? null })
    },
  },
  {
    name: 'today_recent_chat',
    description: '读取 Today 主会话最近的消息，用于延续上下文。',
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
    async run(args) {
      const data = await getJson('/v1/messages')
      const limit = Math.min(Math.max(Number(args.limit) || 12, 1), 30)
      const items = (data?.data?.items ?? []).filter((m) => m.text).slice(-limit).map((m) => ({ role: m.role, text: m.text }))
      return text(items)
    },
  },
]

const byName = new Map(tools.map((tool) => [tool.name, tool]))

function send(payload) { process.stdout.write(JSON.stringify(payload) + '\n') }

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
rl.on('line', async (line) => {
  if (!line.trim()) return
  let message
  try { message = JSON.parse(line) } catch { return }
  const { id, method, params } = message
  if (method === 'initialize') {
    return send({ jsonrpc: '2.0', id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'today', version: '1.0.0' } } })
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return
  if (method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) } })
  }
  if (method === 'tools/call') {
    const name = params?.name
    const tool = byName.get(name)
    if (!tool) return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool ${name}` } })
    try {
      const result = await tool.run(params?.arguments ?? {})
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: String(result).slice(0, 12000) }] } })
    } catch (error) {
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `Today 工具调用失败：${String(error?.message ?? error)}` }], isError: true } })
    }
  }
  if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown method ${method}` } })
})
