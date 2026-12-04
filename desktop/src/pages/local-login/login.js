(() => {
  'use strict'
  const form = document.getElementById('login')
  const username = document.getElementById('username')
  const password = document.getElementById('password')
  const button = document.getElementById('submit')
  const status = document.getElementById('status')
  let submitting = false
  let navigating = false
  const navigate = () => {
    if (navigating) return
    navigating = true
    password.value = ''
    location.replace('/today')
  }
  const message = error => {
    if (error?.code === 'AUTH_REQUIRED') return '账号或密码不正确，请重试。'
    if (error?.code === 'INVALID_ARGUMENT') return '请填写有效的账号和密码。'
    if (error?.code === 'RESOURCE_EXHAUSTED') return '尝试次数过多，请稍后重试。'
    if (error?.code === 'UNSUPPORTED') return '此运行时未启用本地账号登录。'
    return '本地认证服务暂不可用，请确认后端已启动并配置账号密码。'
  }
  async function start() {
    const api = window.__DesktopWebExtendedAPI
    if (!api?.account?.verifyLocalCredentials) throw new Error('Local account bridge unavailable')
    await api.account.subscribe('changed', snapshot => {
      if (snapshot.status === 'signed-in' && !submitting) navigate()
    })
    if ((await api.account.getAccountSnapshot()).status === 'signed-in') return navigate()
    status.textContent = ''
    button.disabled = false
    form.addEventListener('submit', async event => {
      event.preventDefault()
      if (submitting) return
      submitting = true
      button.disabled = true
      status.textContent = '正在验证…'
      try {
        await api.account.verifyLocalCredentials({ username: username.value, password: password.value })
        password.value = ''
        const snapshot = await api.account.getAccountSnapshot()
        if (snapshot.status !== 'signed-in') throw new Error('Account was not committed')
        navigate()
      } catch (error) {
        password.value = ''
        status.textContent = message(error)
        password.focus()
      } finally {
        submitting = false
        button.disabled = false
      }
    })
    // A hidden native window may not paint until reportReady allows it to show.
    await api.shell.reportReady({ surface: 'login' })
  }
  start().catch(() => { status.textContent = '桌面账户服务尚未就绪，请重新启动本地运行时。' })
})()
