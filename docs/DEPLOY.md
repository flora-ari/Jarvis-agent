# Deployment

## Server

- Ubuntu 24.04
- Node.js 22+
- nginx + HTTPS
- systemd 服务：`today-backend`
- 后端目录：`/opt/today-backend`

## 环境变量

`/opt/today-backend/.env.local`：

```env
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
LOCAL_ACCOUNT=...
LOCAL_PASSWORD=...
LOCAL_USER_NAME=...
LOCAL_JWT_SECRET=...
IP_ALLOWLIST=true
```

不要把该文件提交到仓库。

## nginx

- `/api/auth/` → `127.0.0.1:8788`
- 其余路径 → `127.0.0.1:8787`
- 支持 WebSocket upgrade
- 微信回调 `/bridge/wechat/official` 和 `/MP_verify_*` 允许微信服务器访问

## systemd

```ini
[Unit]
Description=Today backend
After=network.target

[Service]
WorkingDirectory=/opt/today-backend
ExecStart=/usr/bin/node --env-file=.env.local server.mjs
Restart=always
User=today

[Install]
WantedBy=multi-user.target
```

## 部署

```bash
rsync -av server/ root@HOST:/opt/today-backend/
ssh root@HOST 'chown -R today:today /opt/today-backend && systemctl restart today-backend'
```

## 健康检查

```bash
curl -s https://YOUR_DOMAIN/health
```
