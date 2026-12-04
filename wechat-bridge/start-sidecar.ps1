$envFile = 'D:\TodayCN-RE\wechat-bridge\openclaw-sidecar.env'
Get-Content $envFile | ForEach-Object {
  if ($_ -match '^([^=]+)=(.*)$') { [Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process') }
}
node D:\TodayCN-RE\wechat-bridge\openclaw-sidecar.mjs
