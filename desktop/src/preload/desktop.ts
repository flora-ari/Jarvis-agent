import { isTodayDemoSceneUrl } from '../modules/today-demo-document/index';
import { WebPeerManager } from '../../packages/platform-interface/generated/bridge/web-peer/services/manager/index';
import { isDesktopErrorPageUrl } from '../modules/error-page/utils';
import { ERROR_PAGE_RESTART_CHANNEL } from '../consts/ipc';
import * as external_electron_namespaceObject from 'electron';








if (process.isMainFrame !== false && !isTodayDemoSceneUrl(globalThis.location.href)) {
    WebPeerManager.create(external_electron_namespaceObject.contextBridge, external_electron_namespaceObject.ipcRenderer).expose();
}
if (isDesktopErrorPageUrl(globalThis.location.href)) {
    const errorPageAPI = {
        restart: ()=>external_electron_namespaceObject.ipcRenderer.invoke(ERROR_PAGE_RESTART_CHANNEL)
    };
    external_electron_namespaceObject.contextBridge.exposeInMainWorld('ClientErrorPageAPI', Object.freeze(errorPageAPI));
}


// --- restored side-effect imports ---
import './memory-diagnostics';
