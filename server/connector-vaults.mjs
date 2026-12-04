// Local credential-backed connectors.
// These are real API integrations that work with a user-supplied token/key.
// The client renders `authMethod: "vault"` credential forms from this config.

const JSON_HEADERS = { accept: 'application/json', 'content-type': 'application/json' }

function trim(value, max = 6000) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  return String(text ?? '').slice(0, max)
}

async function httpJson(url, { method = 'GET', headers = {}, body, timeout = 15000 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(url, {
      method,
      headers: { ...JSON_HEADERS, ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
    const text = await res.text()
    let data
    try { data = text ? JSON.parse(text) : null } catch { data = text }
    if (!res.ok) {
      const message = data && typeof data === 'object'
        ? data.error?.message || data.message || data.error || JSON.stringify(data)
        : String(data || res.statusText)
      throw new Error(`${res.status} ${String(message).slice(0, 300)}`)
    }
    return data
  } finally {
    clearTimeout(timer)
  }
}

function qs(params) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  return search.toString()
}

const secret = (key, label, description, placeholder = '') => ({ key, label, type: 'secret', required: true, description, placeholder })

export const VAULT_CONNECTORS = {
  'tencent-map': {
    name: '腾讯地图',
    fields: [secret('key', '腾讯位置服务 Key', '在腾讯位置服务控制台创建 Key，并开启 WebServiceAPI。', '例如 ABCD-1234-EFGH-IJKL')],
    instructions: [
      { id: 'tencent-map-key', type: 'link', label: '打开腾讯位置服务控制台', description: '创建 Key 后开启 WebServiceAPI。', url: 'https://lbs.qq.com/dev/console/application/mine' },
    ],
    async validate(creds) {
      const data = await httpJson(`https://apis.map.qq.com/ws/geocoder/v1/?${qs({ address: '北京', key: creds.key })}`)
      if (data?.status !== 0) throw new Error(data?.message || '腾讯位置服务 Key 无效')
      return { accountLabel: '腾讯位置服务' }
    },
    tools: [
      {
        name: 'search_places',
        description: 'Search places by keyword using Tencent Maps.',
        parameters: { type: 'object', properties: { keyword: { type: 'string' }, region: { type: 'string', description: 'City name, e.g. 深圳' }, page_size: { type: 'number' } }, required: ['keyword'] },
        async run(creds, args) {
          const boundary = args.region ? `region(${args.region},0)` : 'region(全国,0)'
          const data = await httpJson(`https://apis.map.qq.com/ws/place/v1/search?${qs({ keyword: args.keyword, boundary, page_size: args.page_size ?? 10, key: creds.key })}`)
          return trim(data)
        },
      },
      {
        name: 'geocode',
        description: 'Convert an address into latitude/longitude using Tencent Maps.',
        parameters: { type: 'object', properties: { address: { type: 'string' } }, required: ['address'] },
        async run(creds, args) {
          return trim(await httpJson(`https://apis.map.qq.com/ws/geocoder/v1/?${qs({ address: args.address, key: creds.key })}`))
        },
      },
      {
        name: 'reverse_geocode',
        description: 'Resolve latitude/longitude into an address.',
        parameters: { type: 'object', properties: { latitude: { type: 'number' }, longitude: { type: 'number' } }, required: ['latitude', 'longitude'] },
        async run(creds, args) {
          return trim(await httpJson(`https://apis.map.qq.com/ws/geocoder/v1/?${qs({ location: `${args.latitude},${args.longitude}`, key: creds.key })}`))
        },
      },
      {
        name: 'driving_direction',
        description: 'Get a driving route between two coordinate pairs (lat,lng).',
        parameters: { type: 'object', properties: { from: { type: 'string', description: 'latitude,longitude' }, to: { type: 'string', description: 'latitude,longitude' } }, required: ['from', 'to'] },
        async run(creds, args) {
          return trim(await httpJson(`https://apis.map.qq.com/ws/direction/v1/driving/?${qs({ from: args.from, to: args.to, key: creds.key })}`))
        },
      },
    ],
  },

  notion: {
    name: 'Notion',
    fields: [secret('token', 'Notion Integration Token', '在 Notion 创建 Internal Integration，复制 secret，并把目标页面/数据库分享给该集成。', 'secret_xxx 或 ntn_xxx')],
    instructions: [
      { id: 'notion-integrations', type: 'link', label: '创建 Notion Integration', url: 'https://www.notion.so/my-integrations' },
    ],
    async validate(creds) {
      const data = await httpJson('https://api.notion.com/v1/users/me', { headers: { authorization: `Bearer ${creds.token}`, 'notion-version': '2022-06-28' } })
      return { accountLabel: data?.bot?.owner?.workspace?.name || data?.name || 'Notion' }
    },
    tools: [
      {
        name: 'search',
        description: 'Search pages and databases shared with the integration.',
        parameters: { type: 'object', properties: { query: { type: 'string' }, page_size: { type: 'number' } } },
        async run(creds, args) {
          return trim(await httpJson('https://api.notion.com/v1/search', { method: 'POST', headers: { authorization: `Bearer ${creds.token}`, 'notion-version': '2022-06-28' }, body: { query: args.query ?? '', page_size: args.page_size ?? 10 } }))
        },
      },
      {
        name: 'get_page',
        description: 'Retrieve a Notion page by id.',
        parameters: { type: 'object', properties: { page_id: { type: 'string' } }, required: ['page_id'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.notion.com/v1/pages/${encodeURIComponent(args.page_id)}`, { headers: { authorization: `Bearer ${creds.token}`, 'notion-version': '2022-06-28' } }))
        },
      },
      {
        name: 'query_database',
        description: 'Query a Notion database (returns pages/rows).',
        parameters: { type: 'object', properties: { database_id: { type: 'string' }, page_size: { type: 'number' } }, required: ['database_id'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.notion.com/v1/databases/${encodeURIComponent(args.database_id)}/query`, { method: 'POST', headers: { authorization: `Bearer ${creds.token}`, 'notion-version': '2022-06-28' }, body: { page_size: args.page_size ?? 20 } }))
        },
      },
      {
        name: 'create_page',
        description: 'Create a child page under an existing Notion page.',
        parameters: { type: 'object', properties: { parent_page_id: { type: 'string' }, title: { type: 'string' } }, required: ['parent_page_id', 'title'] },
        async run(creds, args) {
          return trim(await httpJson('https://api.notion.com/v1/pages', {
            method: 'POST',
            headers: { authorization: `Bearer ${creds.token}`, 'notion-version': '2022-06-28' },
            body: {
              parent: { page_id: args.parent_page_id },
              properties: { title: { title: [{ text: { content: args.title } }] } },
            },
          }))
        },
      },
      {
        name: 'append_text',
        description: 'Append a paragraph to a Notion block/page.',
        parameters: { type: 'object', properties: { block_id: { type: 'string' }, text: { type: 'string' } }, required: ['block_id', 'text'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.notion.com/v1/blocks/${encodeURIComponent(args.block_id)}/children`, {
            method: 'PATCH',
            headers: { authorization: `Bearer ${creds.token}`, 'notion-version': '2022-06-28' },
            body: { children: [{ object: 'block', type: 'paragraph', paragraph: { rich_text: [{ type: 'text', text: { content: args.text } }] } }] },
          }))
        },
      },
    ],
  },

  todoist: {
    name: 'Todoist',
    fields: [secret('token', 'Todoist API Token', 'Todoist → 设置 → 集成 → 开发者 → API Token。', '')],
    instructions: [{ id: 'todoist-token', type: 'link', label: '打开 Todoist 集成设置', url: 'https://app.todoist.com/app/settings/integrations/developer' }],
    async validate(creds) {
      await httpJson('https://api.todoist.com/rest/v2/projects?limit=1', { headers: { authorization: `Bearer ${creds.token}` } })
      return { accountLabel: 'Todoist' }
    },
    tools: [
      {
        name: 'list_projects',
        description: 'List Todoist projects.',
        parameters: { type: 'object', properties: {} },
        async run(creds) {
          return trim(await httpJson('https://api.todoist.com/rest/v2/projects', { headers: { authorization: `Bearer ${creds.token}` } }))
        },
      },
      {
        name: 'list_tasks',
        description: 'List Todoist tasks, optionally filtered by project.',
        parameters: { type: 'object', properties: { project_id: { type: 'string' }, filter: { type: 'string' } } },
        async run(creds, args) {
          const query = qs({ project_id: args.project_id, filter: args.filter })
          return trim(await httpJson(`https://api.todoist.com/rest/v2/tasks${query ? `?${query}` : ''}`, { headers: { authorization: `Bearer ${creds.token}` } }))
        },
      },
      {
        name: 'create_task',
        description: 'Create a Todoist task.',
        parameters: { type: 'object', properties: { content: { type: 'string' }, description: { type: 'string' }, due_string: { type: 'string' }, project_id: { type: 'string' } }, required: ['content'] },
        async run(creds, args) {
          return trim(await httpJson('https://api.todoist.com/rest/v2/tasks', {
            method: 'POST',
            headers: { authorization: `Bearer ${creds.token}` },
            body: { content: args.content, description: args.description, due_string: args.due_string, project_id: args.project_id },
          }))
        },
      },
      {
        name: 'close_task',
        description: 'Close (complete) a Todoist task.',
        parameters: { type: 'object', properties: { task_id: { type: 'string' } }, required: ['task_id'] },
        async run(creds, args) {
          const res = await fetch(`https://api.todoist.com/rest/v2/tasks/${encodeURIComponent(args.task_id)}/close`, {
            method: 'POST', headers: { authorization: `Bearer ${creds.token}` },
          })
          if (!res.ok) throw new Error(`Todoist ${res.status}`)
          return `Closed task ${args.task_id}`
        },
      },
    ],
  },

  linear: {
    name: 'Linear',
    fields: [secret('apiKey', 'Linear API Key', 'Linear → Settings → API → Personal API keys。', 'lin_api_xxx')],
    instructions: [{ id: 'linear-api', type: 'link', label: '打开 Linear API 设置', url: 'https://linear.app/settings/api' }],
    async validate(creds) {
      const data = await linearGraphql(creds, '{ viewer { id name email } }')
      return { accountLabel: data?.viewer?.name || 'Linear' }
    },
    tools: [
      {
        name: 'list_issues',
        description: 'List recent Linear issues.',
        parameters: { type: 'object', properties: { limit: { type: 'number' } } },
        async run(creds, args) {
          const data = await linearGraphql(creds, `query { issues(first: ${Math.min(Math.max(Number(args.limit) || 20, 1), 50)}) { nodes { id identifier title state { name } assignee { name } url updatedAt } } }`)
          return trim(data)
        },
      },
      {
        name: 'list_teams',
        description: 'List Linear teams (needed to create issues).',
        parameters: { type: 'object', properties: {} },
        async run(creds) {
          return trim(await linearGraphql(creds, '{ teams { nodes { id name key } } }'))
        },
      },
      {
        name: 'create_issue',
        description: 'Create a Linear issue.',
        parameters: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, teamId: { type: 'string' } }, required: ['title', 'teamId'] },
        async run(creds, args) {
          const data = await linearGraphql(creds, `mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id identifier title url } } }`, {
            input: { title: args.title, description: args.description, teamId: args.teamId },
          })
          return trim(data)
        },
      },
      {
        name: 'list_projects',
        description: 'List Linear projects.',
        parameters: { type: 'object', properties: {} },
        async run(creds) {
          return trim(await linearGraphql(creds, '{ projects(first: 50) { nodes { id name state url } } }'))
        },
      },
    ],
  },

  slack: {
    name: 'Slack',
    fields: [secret('token', 'Slack Bot/User Token', '创建 Slack App，添加 channels:read、chat:write、users:read 权限后安装到工作区，复制 Bot User OAuth Token。', 'xoxb-...')],
    instructions: [{ id: 'slack-apps', type: 'link', label: '打开 Slack App 管理', url: 'https://api.slack.com/apps' }],
    async validate(creds) {
      const data = await slackApi(creds, 'auth.test')
      if (!data?.ok) throw new Error(data?.error || 'Slack token 无效')
      return { accountLabel: `${data.team || 'Slack'} / ${data.user || ''}`.trim() }
    },
    tools: [
      {
        name: 'list_channels',
        description: 'List Slack channels the token can see.',
        parameters: { type: 'object', properties: { limit: { type: 'number' } } },
        async run(creds, args) {
          return trim(await slackApi(creds, `conversations.list?${qs({ limit: args.limit ?? 50, exclude_archived: true })}`))
        },
      },
      {
        name: 'read_channel',
        description: 'Read recent messages from a Slack channel.',
        parameters: { type: 'object', properties: { channel: { type: 'string' }, limit: { type: 'number' } }, required: ['channel'] },
        async run(creds, args) {
          return trim(await slackApi(creds, `conversations.history?${qs({ channel: args.channel, limit: args.limit ?? 20 })}`))
        },
      },
      {
        name: 'send_message',
        description: 'Send a message to a Slack channel.',
        parameters: { type: 'object', properties: { channel: { type: 'string' }, text: { type: 'string' } }, required: ['channel', 'text'] },
        async run(creds, args) {
          return trim(await slackApi(creds, 'chat.postMessage', { method: 'POST', body: { channel: args.channel, text: args.text } }))
        },
      },
      {
        name: 'list_users',
        description: 'List Slack workspace users.',
        parameters: { type: 'object', properties: { limit: { type: 'number' } } },
        async run(creds, args) {
          return trim(await slackApi(creds, `users.list?${qs({ limit: args.limit ?? 50 })}`))
        },
      },
    ],
  },

  gitlab: {
    name: 'GitLab',
    fields: [secret('token', 'GitLab Personal Access Token', 'GitLab → Preferences → Access Tokens，勾选 api / read_api。', 'glpat-...')],
    instructions: [{ id: 'gitlab-token', type: 'link', label: '打开 GitLab Access Tokens', url: 'https://gitlab.com/-/user_settings/personal_access_tokens' }],
    async validate(creds) {
      const user = await httpJson('https://gitlab.com/api/v4/user', { headers: { 'private-token': creds.token } })
      return { accountLabel: user?.username || user?.name || 'GitLab' }
    },
    tools: [
      {
        name: 'list_projects',
        description: 'List GitLab projects you are a member of.',
        parameters: { type: 'object', properties: { limit: { type: 'number' } } },
        async run(creds, args) {
          return trim(await httpJson(`https://gitlab.com/api/v4/projects?${qs({ membership: true, per_page: Math.min(Number(args.limit) || 20, 50), order_by: 'last_activity_at' })}`, { headers: { 'private-token': creds.token } }))
        },
      },
      {
        name: 'list_issues',
        description: 'List GitLab issues assigned to you.',
        parameters: { type: 'object', properties: { scope: { type: 'string' }, limit: { type: 'number' } } },
        async run(creds, args) {
          return trim(await httpJson(`https://gitlab.com/api/v4/issues?${qs({ scope: args.scope || 'assigned_to_me', per_page: Math.min(Number(args.limit) || 20, 50) })}`, { headers: { 'private-token': creds.token } }))
        },
      },
      {
        name: 'search',
        description: 'Search GitLab projects or issues.',
        parameters: { type: 'object', properties: { query: { type: 'string' }, scope: { type: 'string' } }, required: ['query'] },
        async run(creds, args) {
          return trim(await httpJson(`https://gitlab.com/api/v4/search?${qs({ search: args.query, scope: args.scope || 'issues' })}`, { headers: { 'private-token': creds.token } }))
        },
      },
      {
        name: 'create_issue',
        description: 'Create an issue in a GitLab project.',
        parameters: { type: 'object', properties: { project_id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' } }, required: ['project_id', 'title'] },
        async run(creds, args) {
          return trim(await httpJson(`https://gitlab.com/api/v4/projects/${encodeURIComponent(args.project_id)}/issues`, { method: 'POST', headers: { 'private-token': creds.token }, body: { title: args.title, description: args.description } }))
        },
      },
    ],
  },

  airtable: {
    name: 'Airtable',
    fields: [secret('token', 'Airtable Personal Access Token', 'Airtable → Developer hub → Personal access tokens，至少勾选 data.records:read/write。', 'pat...')],
    instructions: [{ id: 'airtable-token', type: 'link', label: '打开 Airtable Token 管理', url: 'https://airtable.com/create/tokens' }],
    async validate(creds) {
      const data = await httpJson('https://api.airtable.com/v0/meta/whoami', { headers: { authorization: `Bearer ${creds.token}` } })
      return { accountLabel: data?.email || 'Airtable' }
    },
    tools: [
      {
        name: 'list_records',
        description: 'List records from an Airtable table. baseId starts with app..., table is the table name or id.',
        parameters: { type: 'object', properties: { baseId: { type: 'string' }, table: { type: 'string' }, maxRecords: { type: 'number' } }, required: ['baseId', 'table'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.airtable.com/v0/${encodeURIComponent(args.baseId)}/${encodeURIComponent(args.table)}?${qs({ maxRecords: args.maxRecords ?? 20 })}`, { headers: { authorization: `Bearer ${creds.token}` } }))
        },
      },
      {
        name: 'create_record',
        description: 'Create an Airtable record. fieldsJson is a JSON object string.',
        parameters: { type: 'object', properties: { baseId: { type: 'string' }, table: { type: 'string' }, fieldsJson: { type: 'string' } }, required: ['baseId', 'table', 'fieldsJson'] },
        async run(creds, args) {
          let fields
          try { fields = JSON.parse(args.fieldsJson) } catch { throw new Error('fieldsJson 不是合法 JSON') }
          return trim(await httpJson(`https://api.airtable.com/v0/${encodeURIComponent(args.baseId)}/${encodeURIComponent(args.table)}`, { method: 'POST', headers: { authorization: `Bearer ${creds.token}` }, body: { fields } }))
        },
      },
    ],
  },

  figma: {
    name: 'Figma',
    fields: [secret('token', 'Figma Personal Access Token', 'Figma → Settings → Security → Personal access tokens。', 'figd_...')],
    instructions: [{ id: 'figma-token', type: 'link', label: '打开 Figma Token 设置', url: 'https://www.figma.com/settings' }],
    async validate(creds) {
      const data = await httpJson('https://api.figma.com/v1/me', { headers: { 'x-figma-token': creds.token } })
      return { accountLabel: data?.handle || data?.email || 'Figma' }
    },
    tools: [
      {
        name: 'get_file',
        description: 'Read a Figma file by file key (from the file URL).',
        parameters: { type: 'object', properties: { file_key: { type: 'string' }, depth: { type: 'number' } }, required: ['file_key'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.figma.com/v1/files/${encodeURIComponent(args.file_key)}?${qs({ depth: args.depth })}`, { headers: { 'x-figma-token': creds.token } }))
        },
      },
      {
        name: 'list_comments',
        description: 'List comments on a Figma file.',
        parameters: { type: 'object', properties: { file_key: { type: 'string' } }, required: ['file_key'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.figma.com/v1/files/${encodeURIComponent(args.file_key)}/comments`, { headers: { 'x-figma-token': creds.token } }))
        },
      },
      {
        name: 'get_node',
        description: 'Read specific Figma nodes by node ids.',
        parameters: { type: 'object', properties: { file_key: { type: 'string' }, node_ids: { type: 'string', description: 'Comma separated node ids' } }, required: ['file_key', 'node_ids'] },
        async run(creds, args) {
          return trim(await httpJson(`https://api.figma.com/v1/files/${encodeURIComponent(args.file_key)}/nodes?${qs({ ids: args.node_ids })}`, { headers: { 'x-figma-token': creds.token } }))
        },
      },
    ],
  },
}

async function linearGraphql(creds, query, variables) {
  return await httpJson('https://api.linear.app/graphql', {
    method: 'POST',
    headers: { authorization: creds.apiKey },
    body: { query, variables },
  })
}

async function slackApi(creds, method, { method: httpMethod = 'GET', body } = {}) {
  const url = `https://slack.com/api/${method}`
  return await httpJson(url, {
    method: httpMethod,
    headers: { authorization: `Bearer ${creds.token}` },
    body,
  })
}

export function getVaultConfig(connectorId) {
  return VAULT_CONNECTORS[connectorId] ?? null
}

export function buildVaultForm(connectorId) {
  const config = getVaultConfig(connectorId)
  if (!config) return null
  return {
    version: 1,
    title: `连接 ${config.name}`,
    description: `凭据只保存在本地后端，用于代表你调用 ${config.name} API。`,
    instructions: config.instructions ?? [],
    fields: config.fields,
    actions: { submitLabel: '保存并连接', verifyingLabel: '正在验证…', deleteLabel: '断开连接' },
  }
}

export async function validateVaultCredentials(connectorId, values) {
  const config = getVaultConfig(connectorId)
  if (!config) throw new Error('该连接器暂不支持本地凭据')
  const missing = config.fields.filter((field) => field.required && !String(values?.[field.key] ?? '').trim()).map((field) => field.key)
  if (missing.length) throw new Error(`请填写：${missing.join(', ')}`)
  return await config.validate(values)
}

export function connectorToolsFor(connectorId) {
  return getVaultConfig(connectorId)?.tools ?? []
}

export async function executeConnectorTool(connectorId, toolName, credentials, args) {
  const tool = connectorToolsFor(connectorId).find((item) => item.name === toolName)
  if (!tool) throw new Error(`未知工具 ${toolName}`)
  return await tool.run(credentials, args ?? {})
}
