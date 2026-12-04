import { isBusinessLicenseUrl } from './utils';
import { BUSINESS_LICENSE_REFERRER } from './consts';
import { ShellChildWindowLoading } from '../child-window-loading/index';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class ShellBusinessLicenseWindow {
    tryOpen(url) {
        if ( false || !isBusinessLicenseUrl(url)) {
            return false;
        }
        this.open(url);
        return true;
    }
    async open(url) {
        let window;
        try {
            const browserSession = external_electron_.session.fromPartition(`today-business-license-${(0,external_node_crypto_.randomUUID)()}`);
            browserSession.setPermissionCheckHandler(()=>false);
            browserSession.setPermissionRequestHandler((_contents, _permission, callback)=>{
                callback(false);
            });
            window = new external_electron_.BrowserWindow({
                autoHideMenuBar: true,
                backgroundColor: '#ffffff',
                height: 720,
                width: 960,
                show: false,
                webPreferences: {
                    contextIsolation: true,
                    nodeIntegration: false,
                    sandbox: true,
                    session: browserSession,
                    webviewTag: false
                }
            });
            window.webContents.setWindowOpenHandler(()=>({
                    action: 'deny'
                }));
            window.webContents.on('will-attach-webview', (event)=>{
                event.preventDefault();
            });
            const guardNavigation = (event, targetUrl)=>{
                if (!isBusinessLicenseUrl(targetUrl)) {
                    event.preventDefault();
                }
            };
            window.webContents.on('will-navigate', guardNavigation);
            window.webContents.on('will-redirect', guardNavigation);
            this.childWindowLoading.open(window, {
                initialUrl: url,
                presentation: 'default',
                waitForNonBlank: false
            });
            await window.loadURL(url, {
                httpReferrer: BUSINESS_LICENSE_REFERRER
            });
        } catch  {
            if (window && !window.isDestroyed()) {
                window.close();
            }
        }
    }
}
__decorate([
    inject(ShellChildWindowLoading),
    __metadata("design:type", typeof ShellChildWindowLoading === "undefined" ? Object : ShellChildWindowLoading)
], ShellBusinessLicenseWindow.prototype, "childWindowLoading", void 0);
ShellBusinessLicenseWindow = __decorate([
    injectable()
], ShellBusinessLicenseWindow);

;

export { ShellBusinessLicenseWindow };
