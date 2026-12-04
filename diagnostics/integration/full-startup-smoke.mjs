// Diagnostic only: runs the real prepared entry behind a reversible bootstrap.
// JS network guards are best-effort, not an OS sandbox for native subprocesses.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import http from 'node:http'
import { startIsolatedBackend } from '../backend-startup/backend-fixture.mjs'
const localAuth=process.argv.includes('--local-auth')
const previewOnly=process.argv.includes('--preview-only')
const syntheticCredentials={username:'Integration User',password:' fixture-password-🙂 '}
let backend,denyProxy
const here=path.dirname(fileURLToPath(import.meta.url)), runtime=path.resolve(here,'../../desktop/dev-runtime')
const out=fs.mkdtempSync(path.join(here,'run-')), executable=path.join(runtime,'TodayCN.runtime.exe'), payload=path.join(runtime,'resources/app')
const metadataFile=path.join(payload,'package.json'), originalMetadata=fs.readFileSync(metadataFile), metadata=JSON.parse(originalMetadata)
if(metadata.main!=='dist/app/main/index.js'||metadata.todayDesktopUpdateEnabled!==false)throw new Error('Prepare an update-disabled runtime first')
const backup=path.join(out,'original-package.json'), bootstrap=path.join(payload,`startup-smoke-${path.basename(out)}.cjs`)
const diagnosticMetadata=Buffer.from(JSON.stringify({...metadata,main:path.basename(bootstrap)},null,2)+'\n')
const stage=metadataFile+`.${path.basename(out)}.next`
const report={output:out,entry:metadata.main,guardInstalled:false,startupPassed:false,interaction:null,windows:[],metadataRestored:false,cleanupVerified:false,passed:false}
const inheritedSystemEnv=Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(PATH|PATHEXT|SystemRoot|WINDIR|COMSPEC|SystemDrive|ProgramData|ProgramFiles|ProgramFiles\(x86\)|USERPROFILE|HOMEDRIVE|HOMEPATH|APPDATA|LOCALAPPDATA|TEMP|TMP|OS|NUMBER_OF_PROCESSORS|PROCESSOR_ARCHITECTURE|LANG|LC_ALL|TZ)$/i.test(key)))
const env={...inheritedSystemEnv,NEXT_TELEMETRY_DISABLED:'1'}
for(const key of Object.keys(env))if(/^(NODE_OPTIONS|ELECTRON_RUN_AS_NODE|TODAY_|INSPECTABLE|INSPECT_PORT|BACKEND_LANE|POSTHOG|SENTRY)/.test(key))delete env[key]
for(const key of ['APPDATA','LOCALAPPDATA','TEMP','TMP']){const dir=path.join(out,key);fs.mkdirSync(dir);env[key]=dir}
env.TODAY_HTTP_PROXY='127.0.0.1:9'
let child,ws,stdout='',stderr='',closed=false,modified=false,sequence=0,exited
const pending=new Map(),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function waitUntil(check,ms,label){const end=Date.now()+ms;while(Date.now()<end){const v=await check();if(v)return v;if(closed)throw new Error('Process exited before '+label);await delay(100)}throw new Error('Timeout: '+label)}
function fixtureRequests(){
  if(!backend)return []
  if(typeof backend.requestRecords==='function')return backend.requestRecords()
  const log=path.join(backend.dir,'requests.log');if(!fs.existsSync(log))return []
  return fs.readFileSync(log,'utf8').split(/\r?\n/).filter(Boolean).flatMap(line=>{try{const r=JSON.parse(line);if(!r.method||!r.url)return [];return [{kind:r.host,method:r.method,path:new URL(r.url,'http://fixture.invalid').pathname,status:r.status}]}catch{return []}})
}
function fixtureSocketEvents(){
  if(!backend)return []
  const log=path.join(backend.dir,'requests.log');if(!fs.existsSync(log))return []
  return fs.readFileSync(log,'utf8').split(/\r?\n/).filter(Boolean).flatMap(line=>{try{const r=JSON.parse(line);if(r.event==='ws-open')return [{event:r.event,path:new URL(r.url,'http://fixture.invalid').pathname}];if(r.event==='ws-message')return [{event:r.event,type:r.message?.type}];return []}catch{return []}})
}
async function send(method,params={}){const id=++sequence;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Inspector timeout: '+method))},15000);pending.set(id,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});ws.send(JSON.stringify({id,method,params}))})}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result?.value}
try{
  denyProxy=http.createServer((_req,res)=>{res.writeHead(502);res.end('External requests are disabled for this fixture')})
  denyProxy.on('connect',(_req,socket)=>socket.destroy())
  await new Promise((resolve,reject)=>{denyProxy.once('error',reject);denyProxy.listen(0,'127.0.0.1',resolve)})
  env.TODAY_HTTP_PROXY='127.0.0.1:'+denyProxy.address().port
  if(localAuth){
    if(metadata.todayDesktopLocalMode!==true)throw new Error('Rebuild and prepare the local-mode runtime before GUI authentication acceptance')
    backend=await startIsolatedBackend({...syntheticCredentials,requireAuth:true})
    env.TODAY_DESKTOP_LOCAL_MODE='1';env.TODAY_LOCAL_API_ORIGIN=backend.apiOrigin;env.TODAY_LOCAL_AUTH_ORIGIN=backend.authOrigin
    report.backend={apiOrigin:backend.apiOrigin,authOrigin:backend.authOrigin}
  }
  fs.writeFileSync(backup,originalMetadata,{flag:'wx'})
  fs.writeFileSync(bootstrap,`try{globalThis.__startupSmokeRoot=${JSON.stringify(out)};globalThis.__startupSmokePayload=${JSON.stringify(payload)};globalThis.__startupSmokeLocalMode=${JSON.stringify(localAuth)};eval(require('node:fs').readFileSync(${JSON.stringify(path.join(here,'startup-guard.cjs'))},'utf8'));console.log('FULL_STARTUP_GUARD_INSTALLED');import(require('node:url').pathToFileURL(${JSON.stringify(path.join(payload,metadata.main))}).href).catch(e=>{console.error(e.stack);process.exit(91)})}catch(e){console.error(e.stack);process.exit(90)}`,{flag:'wx'})
  fs.writeFileSync(stage,diagnosticMetadata,{flag:'wx'});fs.renameSync(stage,metadataFile);modified=true
  child=spawn(executable,['--inspect=127.0.0.1:0','--disable-background-networking'],{cwd:runtime,env,stdio:['ignore','pipe','pipe'],windowsHide:false})
  child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b)
  exited=new Promise(resolve=>{child.once('exit',(code,signal)=>{closed=true;report.exit={code,signal};resolve()});child.once('error',e=>{closed=true;report.processError=e.message;resolve()})})
  const endpoint=await waitUntil(()=>stderr.match(/Debugger listening on (ws:\/\/127\.0\.0\.1:\d+\/[^\s]+)/)?.[1],20000,'owned Inspector')
  ws=new WebSocket(endpoint);await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})})
  ws.addEventListener('message',event=>{const m=JSON.parse(event.data),p=pending.get(m.id);if(!p)return;pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result)})
  await send('Runtime.enable');await waitUntil(()=>stdout.includes('FULL_STARTUP_GUARD_INSTALLED'),10000,'guard marker');report.guardInstalled=true
  await waitUntil(()=>stderr.includes('"name":"shell.reportReady"')&&stderr.includes('"surface":"login"'),45000,'actual login surface-ready')
  report.surfaces=await evaluate(`(()=>{const e=globalThis.__startupSmokeElectron;return {windows:e.BaseWindow.getAllWindows().map(w=>({id:w.id,visible:w.isVisible(),title:w.getTitle()})),contents:e.webContents.getAllWebContents().map(w=>({id:w.id,type:w.getType(),url:w.getURL().split('?')[0],loading:w.isLoading()}))}})()`)
  report.guard=await evaluate(`({appData:globalThis.__startupSmokeElectron.app.getPath('appData'),userData:globalThis.__startupSmokeElectron.app.getPath('userData'),blocked:globalThis.__startupSmokeBlocked})`)
  let content=report.surfaces.contents.find(w=>{try{return new URL(w.url).origin==='http://today-desktop.localhost'&&!w.loading}catch{return false}})
  if(!content)throw new Error('No loaded desktop logical-origin WebContents')
  report.dom=await evaluate(`globalThis.__startupSmokeElectron.webContents.fromId(${content.id}).executeJavaScript('JSON.stringify({title:document.title,text:document.body?.innerText?.slice(0,12000),visibility:document.visibilityState,ready:document.readyState,inputs:[...document.querySelectorAll("input")].map(i=>({type:i.type,placeholder:i.placeholder}))})')`)
  const dom=JSON.parse(report.dom)
  if(!localAuth){
  report.interaction=await evaluate(`(async()=>{const w=globalThis.__startupSmokeElectron.webContents.fromId(${content.id});const r=JSON.parse(await w.executeJavaScript('JSON.stringify((()=>{const i=[...document.querySelectorAll("input")].find(i=>i.type!=="checkbox"&&i.type!=="hidden"),b=[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==="由此开始"&&!b.disabled),el=i??b;if(!el)return null;const r=el.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),kind:i?"input":"welcome-button",before:document.body.innerText}})())'));if(!r)return {focused:false,reason:'no safe local control'};for(const type of ['mouseDown','mouseUp'])w.sendInputEvent({type,button:'left',clickCount:1,x:r.x,y:r.y});await new Promise(resolve=>setTimeout(resolve,700));const after=JSON.parse(await w.executeJavaScript('JSON.stringify({focused:document.activeElement?.tagName==="INPUT",type:document.activeElement?.type,text:document.body.innerText.slice(0,5000)})'));return {kind:r.kind,focused:after.focused,clicked:r.kind==='welcome-button',changed:after.text!==r.before,afterText:after.text}})()`)
  }else{
    report.phoneFree=dom.inputs.some(i=>i.type==='password')&&!dom.inputs.some(i=>i.type==='tel')
    if(!report.phoneFree)throw new Error('Local mode did not render the phone-free password form')
    const loginScreenshot=path.join(out,'local-login.png')
    await evaluate(`(async()=>{const w=globalThis.__startupSmokeElectron.webContents.fromId(${content.id});globalThis.__startupSmokeRequire('node:fs').writeFileSync(${JSON.stringify(loginScreenshot)},(await w.capturePage()).toPNG());return true})()`)
    report.localLoginScreenshot=loginScreenshot
    if(previewOnly){
      report.scenario='phone-free-login-visual-preview';report.interaction={previewOnly:true}
      report.visual=await evaluate(`globalThis.__startupSmokeElectron.webContents.fromId(${content.id}).executeJavaScript('JSON.stringify({background:getComputedStyle(document.documentElement).backgroundImage,titleSize:getComputedStyle(document.querySelector("h1")).fontSize,titleWeight:getComputedStyle(document.querySelector("h1")).fontWeight,fieldRadius:getComputedStyle(document.querySelector(".field")).borderRadius,fieldHeight:document.querySelector(".field").getBoundingClientRect().height,formWidth:document.querySelector("form").getBoundingClientRect().width})')`).then(JSON.parse)
    }else{
    const submit=async password=>{
      const code=`(()=>{const u=document.querySelector('input[name="username"]'),p=document.querySelector('input[name="password"]');if(!u||!p||!u.form)throw new Error('Missing local credentials form');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(u,${JSON.stringify(syntheticCredentials.username)});set.call(p,${JSON.stringify(password)});for(const el of [u,p]){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}u.form.requestSubmit();return true})()`
      return evaluate(`globalThis.__startupSmokeElectron.webContents.fromId(${content.id}).executeJavaScript(${JSON.stringify(code)})`)
    }
    await submit('deliberately-wrong-fixture-password')
    await waitUntil(()=>fixtureRequests().some(r=>r.path==='/api/auth/sign-in/username'&&r.status===401),10000,'wrong-password rejection from actual backend')
    const rejected=await waitUntil(async()=>{const v=await evaluate(`(async()=>{const w=globalThis.__startupSmokeElectron.webContents.fromId(${content.id});return JSON.parse(await w.executeJavaScript('(async()=>JSON.stringify({url:location.pathname,error:document.querySelector("[role=alert],#status")?.textContent,submitting:document.querySelector("button[type=submit]")?.disabled,status:(await window.__DesktopWebExtendedAPI.account.getAccountSnapshot()).status}))()'))})()`);return v.error?.trim()&&!v.submitting&&!/正在/.test(v.error)?v:null},5000,'visible invalid-credentials message')
    report.wrongPasswordRejected=rejected.url==='/login'&&rejected.status==='signed-out'&&Boolean(rejected.error?.trim())
    if(!report.wrongPasswordRejected)throw new Error('Wrong password did not leave a visible error and signed-out state')
    await submit(syntheticCredentials.password)
    const accepted=await waitUntil(async()=>evaluate(`(async()=>{const e=globalThis.__startupSmokeElectron;for(const w of e.webContents.getAllWebContents()){const u=new URL(w.getURL()||'about:blank');if(u.origin==='http://today-desktop.localhost'&&u.pathname.startsWith('/today')&&!w.isLoading()){const s=await w.executeJavaScript('window.__DesktopWebExtendedAPI.account.getAccountSnapshot()');if(s.status==='signed-in')return {id:w.id,url:u.origin+u.pathname,status:s.status,userId:s.user?.id}}}return null})()`),30000,'real signed-in account state and workspace navigation')
    content={id:accepted.id,url:accepted.url,type:'window',loading:false};report.account={status:accepted.status,userId:accepted.userId}
    const baseline=fixtureRequests().length
    report.rendererRequest=await evaluate(`globalThis.__startupSmokeElectron.webContents.fromId(${content.id}).executeJavaScript('(async()=>{const r=await fetch("https://api.todayai.cn/v1/users/me",{credentials:"omit"});const b=await r.json();return {status:r.status,userId:b.data?.id??b.user?.id??b.id}})()')`)
    await waitUntil(()=>fixtureRequests().slice(baseline).some(r=>r.kind==='api'&&r.method==='GET'&&r.path==='/v1/users/me'&&r.status===200),10000,'renderer compiled-origin request reaching isolated local API')
    report.rendererReachedLocalApi=report.rendererRequest.status===200&&report.rendererRequest.userId===report.account.userId
    if(!report.rendererReachedLocalApi)throw new Error('Renderer transport returned the wrong account or status')
    report.rendererBackendRequests=fixtureRequests().slice(baseline)
    await waitUntil(()=>fixtureSocketEvents().some(r=>['device.hello','cloud.hello'].includes(r.type)),20000,'actual desktop WebSocket hello on isolated local backend')
    report.socketEvents=fixtureSocketEvents()
    await backend.assertNoExternalRequests()
    report.backendRequests=fixtureRequests();report.loginPassed=Boolean(report.account.userId&&report.wrongPasswordRejected)
    const settleDeadline=Date.now()+15000
    do{report.workspaceDom=await evaluate(`globalThis.__startupSmokeElectron.webContents.fromId(${content.id}).executeJavaScript('JSON.stringify({text:document.body.innerText.slice(0,12000),ready:document.readyState,visibility:document.visibilityState,spinners:document.querySelectorAll("[class*=animate-spin],[role=progressbar]").length})')`).then(JSON.parse);if(report.workspaceDom.spinners===0&&report.workspaceDom.text.trim().length>0)break;await delay(500)}while(Date.now()<settleDeadline)
    report.workspaceSettled=report.workspaceDom.spinners===0&&report.workspaceDom.text.trim().length>0
    report.interaction={wrongPasswordRejected:report.wrongPasswordRejected,correctCredentialsSignedIn:report.loginPassed,workspace:content.url}
    }
  }
  const screenshot=path.join(out,localAuth&&!previewOnly?'workspace.png':'login.png')
  report.image=await evaluate(`(async()=>{const w=globalThis.__startupSmokeElectron.webContents.fromId(${content.id}),i=await w.capturePage(),b=i.toPNG();globalThis.__startupSmokeRequire('node:fs').writeFileSync(${JSON.stringify(screenshot)},b);return {...i.getSize(),bytes:b.length}})()`)
  report.windows=[{...content,screenshot}]
  const inside=dir=>{const r=path.relative(out,dir);return r!==''&&!r.startsWith('..')&&!path.isAbsolute(r)}
  report.pathsIsolated=inside(report.guard.appData)&&inside(report.guard.userData)
  report.startupPassed=report.pathsIsolated&&stderr.includes('"id":"desktop_launch_success"')&&dom.ready==='complete'&&dom.visibility==='visible'&&/这是你的 Today|登录|sign in/i.test(dom.text)&&!/Internal Server Error|Application error:/i.test(dom.text)&&(localAuth?((previewOnly||report.loginPassed)&&report.phoneFree):(report.interaction.focused||(report.interaction.clicked&&report.interaction.changed)))&&report.image.bytes>1000&&report.surfaces.windows.some(w=>w.visible)
}catch(e){
  report.error=e.stack??String(e)
  if(ws?.readyState===WebSocket.OPEN&&report.guardInstalled&&!closed){
    try{report.failureSurface=await evaluate(`(async()=>{const e=globalThis.__startupSmokeElectron,w=e.webContents.getAllWebContents().find(w=>w.getURL().startsWith('http://today-desktop.localhost'));if(!w)return null;const file=globalThis.__startupSmokeRequire('node:path').join(globalThis.__startupSmokeRoot,'failure.png');const info={url:w.getURL().split('?')[0],windows:e.BaseWindow.getAllWindows().map(x=>({visible:x.isVisible(),minimized:x.isMinimized(),bounds:x.getBounds()})),dom:await w.executeJavaScript('JSON.stringify({title:document.title,text:document.body?.innerText,status:document.querySelector("#status")?.textContent,disabled:document.querySelector("button[type=submit]")?.disabled,visibility:document.visibilityState,ready:document.readyState,bridge:typeof window.__DesktopWebExtendedAPI?.account?.verifyLocalCredentials})')};try{globalThis.__startupSmokeRequire('node:fs').writeFileSync(file,(await w.capturePage()).toPNG());info.screenshot=file}catch(error){info.captureError=error.message}return info})()`)}catch(error){report.failureCaptureError=error.message}
    if(localAuth&&report.phoneFree){try{report.rpcDiagnostic=await evaluate(`(async()=>{const w=globalThis.__startupSmokeElectron.webContents.getAllWebContents().find(w=>w.getURL().startsWith('http://today-desktop.localhost'));return w.executeJavaScript(${JSON.stringify(`(async()=>{try{await window.__DesktopWebExtendedAPI.account.verifyLocalCredentials({username:${JSON.stringify(syntheticCredentials.username)},password:'deliberately-wrong-fixture-password'});return {unexpectedSuccess:true}}catch(e){return {code:e.code,message:e.message}}})()`)})})()`)}catch(error){report.rpcDiagnosticError=error.message}}
  }
}
finally{
  // Force-stop the still-owned live root while /T can still identify its entire tree.
  try{
    ws?.close()
    if(child?.pid&&!closed){const k=spawn('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});const code=await new Promise((resolve,reject)=>{k.once('exit',resolve);k.once('error',reject)});await Promise.race([exited,delay(5000)]);report.cleanupVerified=code===0&&closed;report.cleanup={method:'owned live process tree force-stop',code}}
    else report.cleanup={method:'root exited before tree cleanup',verified:false}
  }catch(e){report.cleanupError=e.message}
  try{
    if(modified){if(!fs.readFileSync(metadataFile).equals(diagnosticMetadata))throw new Error('Metadata changed concurrently; restore manually from '+backup);const restore=stage+'.restore';fs.writeFileSync(restore,originalMetadata,{flag:'wx'});fs.renameSync(restore,metadataFile)}
    report.metadataRestored=fs.readFileSync(metadataFile).equals(originalMetadata)
    if(report.metadataRestored&&fs.existsSync(bootstrap))fs.unlinkSync(bootstrap)
    if(fs.existsSync(stage))fs.unlinkSync(stage)
  }catch(e){report.restoreError=e.message;report.recoveryBackup=backup}
  if(backend){
    report.backendRequests=fixtureRequests()
    try{await backend.stop();report.backendStopped=true}catch(e){report.backendStopError=e.message}
  }
  if(denyProxy){try{denyProxy.closeAllConnections();if(denyProxy.listening)await new Promise((resolve,reject)=>denyProxy.close(error=>error?reject(error):resolve()));report.proxyStopped=true}catch(e){report.proxyStopError=e.message}}
  report.credentialLeak=localAuth&&(stdout.includes(syntheticCredentials.password)||stderr.includes(syntheticCredentials.password))
  report.passed=Boolean(report.startupPassed&&report.cleanupVerified&&report.metadataRestored&&(!localAuth||report.backendStopped)&&report.proxyStopped&&!report.credentialLeak)
  fs.writeFileSync(path.join(out,'stdout.log'),stdout);fs.writeFileSync(path.join(out,'stderr.log'),stderr)
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify({output:out,passed:report.passed,error:report.error,windows:report.windows,metadataRestored:report.metadataRestored,cleanupVerified:report.cleanupVerified},null,2))
  process.exitCode=report.passed?0:1
}
