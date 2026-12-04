// Shape-correct fixtures for the settings surfaces that the shipped web
// runtime expects. These are intentionally local/static: the A-scheme backend
// cannot reach Today's cloud, but the UI must still render without errors.

const GUIDE = Object.freeze({ showTryItOut: false, label: '', message: '', ref: 'gref.v1.placeholder' })

const logo = (color, text) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Crect width='120' height='120' rx='24' fill='%23${color}'/%3E%3Ctext x='60' y='72' font-size='36' font-family='sans-serif' text-anchor='middle' fill='white'%3E${text}%3C/text%3E%3C/svg%3E`

export const SKILLS = [
  {
    object: 'skill', name: 'web-research', description: '联网搜索、阅读网页并整理带引用的调研结论',
    iconName: 'globe', source: 'builtin', version: '1.0.0', displaySourceName: '官方',
    showHowItWorks: true, canDelete: false, canDisable: true, providers: [], enabled: true,
    guide: GUIDE,
  },
  {
    object: 'skill', name: 'daily-brief', description: '每天汇总日程、待办和今天最要紧的三件事',
    iconName: 'sun', source: 'builtin', version: '1.0.0', displaySourceName: '官方',
    showHowItWorks: true, canDelete: false, canDisable: true, providers: [], enabled: true,
    guide: GUIDE,
  },
  {
    object: 'skill', name: 'memory-recall', description: '从关于你的长期记忆中检索相关事实和偏好',
    iconName: 'brain', source: 'builtin', version: '1.0.0', displaySourceName: '官方',
    showHowItWorks: true, canDelete: false, canDisable: true, providers: [], enabled: true,
    guide: GUIDE,
  },
  {
    object: 'skill', name: 'code-review', description: '检查代码改动中的缺陷、性能和风格问题',
    iconName: 'code', source: 'builtin', version: '1.0.0', displaySourceName: '官方',
    showHowItWorks: true, canDelete: false, canDisable: true,
    providers: [{ id: 'github', name: 'GitHub', status: 'requires_auth' }], enabled: false, guide: GUIDE,
  },
]

export const SKILL_CONTENT = {
  'web-research': '# Web Research\n\n- 联网搜索\n- 阅读网页\n- 汇总关键结论并附来源',
  'daily-brief': '# Daily Brief\n\n- 读取日程与待办\n- 汇总今天最重要的三件事',
  'memory-recall': '# Memory Recall\n\n- 检索关于用户的长期记忆\n- 只引用与当前问题相关的事实',
  'code-review': '# Code Review\n\n- 检查改动中的缺陷\n- 指出性能与可维护性风险',
}

export const CHANNELS = {
  object: 'list',
  // Real WeChat/Telegram binding requires Today's cloud channel service and a
  // live bot credential. The local A-scheme backend cannot complete that flow,
  // so expose an empty list instead of a connect button that always fails.
  data: [],
}

export const DEVICES = {
  object: 'list',
  data: [
    {
      object: 'device', id: 'local-device', name: 'Windows PC', clientPlatform: 'windows',
      clientType: 'desktop', iconName: 'monitor', platform: 'Windows 11', version: '1.28.1',
      online: true, lastSeenAt: new Date().toISOString(), registeredAt: new Date().toISOString(),
      meta: { clientPlatform: 'windows', name: 'Windows PC', description: '', logoUrl: '' },
      guide: GUIDE,
    },
  ],
}

const connector = (id, name, description, icon, labels) => ({
  source: 'official', object: 'connector', id, name, description, icon,
  platforms: ['cloud'], connectIntro: null, authMethod: 'oauth',
  connectable: false, connected: false, oauthConnected: false, managedConnected: false,
  deviceConnected: false, isOnline: false, labels, comingSoon: true,
  isHiddenFromCatalog: false, connectionState: 'not_connected',
})

export const CONNECTOR_ITEMS = [
  connector('github', 'GitHub', '同步仓库、Issue 和 Pull Request', logo('24292F', 'GH'), ['开发']),
  connector('notion', 'Notion', '读取和更新 Notion 页面与数据库', logo('000000', 'No'), ['效率']),
  connector('google-calendar', 'Google 日历', '读取日程并安排提醒', logo('FF3B30', 'Ca'), ['日程']),
  connector('gmail', 'Gmail', '汇总未读邮件和重要来信', logo('EA4335', 'GM'), ['邮件']),
  connector('slack', 'Slack', '在 Slack 中接收任务和回复', logo('4A154B', 'Sl'), ['协作']),
]

export const CONNECTORS_VIEW = {
  currentPlatform: 'windows',
  items: CONNECTOR_ITEMS,
  groups: [
    {
      key: 'current', label: '这台电脑', sectionTitle: '应用',
      cards: CONNECTOR_ITEMS.map((item) => ({
        cardId: `card-${item.id}`, itemId: item.id, platform: 'windows', stateScope: 'connection',
      })),
    },
  ],
  categoryGroups: [{ key: 'all', label: '全部', itemIds: CONNECTOR_ITEMS.map((item) => item.id) }],
  catalogComplete: true,
  paging: { nextCursor: null, hasMore: false },
}

export const MODEL_CATALOG = {
  official: {
    items: [
      {
        optionId: 'mode.local-deepseek',
        name: '本地 DeepSeek 通道',
        description: '由本地后端转发到 DeepSeek，支持对话、推理和记忆检索',
        publisher: { publisherId: 'today-local', name: 'Today Local', logoUrl: null },
        tags: [{ text: '本地', style: 'green' }],
        disabled: false,
        action: { actionType: 'none' },
      },
    ],
  },
  custom: {
    items: [
      {
        providerId: 'deepseek',
        name: 'DeepSeek',
        logoUrl: null,
        tags: [{ text: '已配置', style: 'green' }],
        apiKeyGuide: null,
        models: [
          { modelId: 'deepseek-chat', name: 'DeepSeek Chat' },
          { modelId: 'deepseek-reasoner', name: 'DeepSeek Reasoner' },
        ],
      },
    ],
  },
}

export const CUSTOM_CONFIGS = {
  items: [
    {
      configId: 'cfg_deepseek_local',
      provider: { providerId: 'deepseek', name: 'DeepSeek', logoUrl: null },
      credentialHint: '已在服务器 .env.local 配置',
      optionId: 'deepseek-chat',
      models: [
        { modelId: 'deepseek-chat', name: 'DeepSeek Chat', optionId: 'deepseek-chat', isSelected: true },
        { modelId: 'deepseek-reasoner', name: 'DeepSeek Reasoner', optionId: 'deepseek-reasoner', isSelected: false },
      ],
    },
  ],
  paging: { nextCursor: null, hasMore: false },
}

export const MODEL_OPTIONS = {
  schemaVersion: 1,
  display: { title: '模型', description: '本地后端当前转发到 DeepSeek' },
  selectedOptionId: 'mode.local-deepseek',
  options: [
    {
      id: 'mode.local-deepseek', disabled: false,
      display: { title: 'DeepSeek（本地通道）', description: '日常对话、写作与任务', availabilityLabel: '本地可用' },
    },
    {
      id: 'mode.deepseek-reasoner', disabled: false,
      display: { title: 'DeepSeek Reasoner', description: '更慢但更强的推理', availabilityLabel: '本地可用' },
    },
  ],
}

export const CONTACT_US = {
  schemaVersion: 1,
  locale: 'zh-CN',
  replyToEmail: 'support@xiaodaiyang.top',
  categories: [
    { value: 'feedback', label: '产品反馈' },
    { value: 'bug_report', label: '问题反馈' },
    { value: 'chat_quality', label: '对话质量' },
    { value: 'memory', label: '记忆' },
    { value: 'app_connections', label: '应用连接' },
    { value: 'billing_and_plans', label: '订阅与套餐' },
    { value: 'usage_limits', label: '用量限制' },
    { value: 'account', label: '账号' },
    { value: 'privacy_and_data', label: '隐私与数据' },
    { value: 'suggestion', label: '建议' },
    { value: 'other', label: '其他' },
  ],
}
