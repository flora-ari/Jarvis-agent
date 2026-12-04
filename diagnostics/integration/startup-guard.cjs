(() => {
  const require = process.getBuiltinModule('node:module').createRequire(globalThis.__startupSmokePayload + '/package.json');
  const electron = require('electron');
  const fs = require('node:fs'), path = require('node:path');
  if (!electron.app || electron.app.isReady()) throw new Error('Diagnostic guard must run before Electron ready');
  globalThis.__startupSmokeRequire = require;
  globalThis.__startupSmokeElectron = electron;
  globalThis.__startupSmokeBlocked = [];
  const blocked = (kind, target) => {
    if (globalThis.__startupSmokeBlocked.length < 100) globalThis.__startupSmokeBlocked.push({kind, target});
  };
  for (const name of ['appData','userData','sessionData','home','desktop','documents','downloads','temp','logs']) {
    const dir = path.join(globalThis.__startupSmokeRoot, name);
    fs.mkdirSync(dir, {recursive:true}); electron.app.setPath(name, dir);
  }
  electron.app.disableHardwareAcceleration();
  electron.app.commandLine.appendSwitch('disable-background-networking');
  // Only the owned diagnostic app: keep rendering while another window covers it.
  electron.app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
  electron.app.commandLine.appendSwitch('disable-renderer-backgrounding');
  electron.app.on('web-contents-created', (_event, contents) => contents.setBackgroundThrottling(false));
  const localHost = host => ['127.0.0.1','localhost','::1','[::1]'].includes(String(host).toLowerCase());
  const localUrl = input => {
    try { const u=new URL(typeof input==='string'||input instanceof URL?input:input.url); return ['file:','data:','about:','devtools:'].includes(u.protocol) || localHost(u.hostname) || u.hostname==='today-desktop.localhost' || (globalThis.__startupSmokeLocalMode===true&&u.origin==='https://api.todayai.cn'); }
    catch { return false; }
  };
  const nodeNet = require('node:net'), connect = nodeNet.Socket.prototype.connect;
  nodeNet.Socket.prototype.connect = function(...args) {
    let v = args[0]; if (Array.isArray(v)) v=v[0];
    let allowed = false, host = 'localhost';
    if (typeof v === 'string') allowed = v.startsWith('\\\\.\\pipe\\today-');
    else if (typeof v === 'number') { host=typeof args[1]==='string'?args[1]:'localhost'; allowed=localHost(host); }
    else if (v && typeof v === 'object') { host=v.host??v.hostname??'localhost'; allowed=v.path?String(v.path).startsWith('\\\\.\\pipe\\today-'):localHost(host); }
    if (!allowed) { blocked('node-network',String(host)); const error=new Error('DIAGNOSTIC_EXTERNAL_NETWORK_BLOCKED'); error.code='ENETUNREACH'; throw error; }
    return connect.apply(this,args);
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (...args) => {
    if (!localUrl(args[0])) { blocked('fetch','external-origin'); return Promise.reject(new Error('DIAGNOSTIC_EXTERNAL_FETCH_BLOCKED')); }
    return originalFetch(...args);
  };
  for (const name of ['setAsDefaultProtocolClient','removeAsDefaultProtocolClient']) electron.app[name] = () => {blocked('protocol-registration',name);return false;};
  electron.app.setLoginItemSettings = () => {blocked('login-item','suppressed');};
  electron.shell.openExternal = async () => {blocked('shell-open-external','suppressed');};
  const guardSession = current => {
    current.webRequest.onBeforeRequest((request, done) => {
      const allowed=localUrl(request.url);if(!allowed)blocked('chromium-network',new URL(request.url).origin);done({cancel:!allowed});
    });
  };
  electron.app.on('session-created', guardSession);
  electron.app.whenReady().then(() => guardSession(electron.session.defaultSession));
  process.getBuiltinModule('node:module').syncBuiltinESMExports();
  return {guardInstalled:true,ready:electron.app.isReady()};
})()
