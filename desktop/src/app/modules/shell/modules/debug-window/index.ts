import { DEBUG_STATE_CHANGED_CHANNEL } from '../../../../../modules/debug-api';
import { getDesktopText } from '../../../../../modules/error-page/copy';
import { DEBUG_SESSION_PARTITION } from './consts';
import { DesktopAssets } from '../../../assets/index';
import { DesktopConfiguration } from '../../../configuration/index';
import { ShellDebugRestartConfirmation } from './modules/restart-confirmation/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class ShellDebugWindow {
    attach(window) {
        this.mainWindow = window;
    }
    detach(window) {
        if (this.mainWindow !== window) {
            return;
        }
        this.mainWindow = undefined;
    }
    get isOpen() {
        const debugWindow = this.debugWindow;
        return Boolean(debugWindow && !debugWindow.isDestroyed());
    }
    sendState(state) {
        const debugWindow = this.debugWindow;
        if (!debugWindow || debugWindow.isDestroyed()) {
            return;
        }
        debugWindow.webContents.send(DEBUG_STATE_CHANGED_CHANNEL, state);
    }
    isMainWindow(window) {
        return this.mainWindow === window;
    }
    isTrustedSender(event) {
        const debugWindow = this.debugWindow;
        if (!debugWindow || debugWindow.isDestroyed()) {
            return false;
        }
        const { sender, senderFrame } = event;
        return sender === debugWindow.webContents && senderFrame === sender.mainFrame;
    }
    async confirmNodeNetworkInspectionRestart(enabled) {
        const action = enabled ? 'enable' : 'disable';
        const detail = enabled ? 'Node Network capture is experimental and may crash the Node thread and shut down the app.' : 'Node Network capture will be disabled after the restart.';
        return await this.confirmRestart(`Restart the app to ${action} Node Network capture?`, detail);
    }
    async confirmStagingServiceRestart() {
        const locale = this.configuration.application.getLocale();
        return await this.restartConfirmation.confirm(this.debugWindow, {
            message: getDesktopText('desktop.debug.staging.restartTitle', locale),
            detail: getDesktopText('desktop.debug.staging.restartDetail', locale),
            restartLabel: getDesktopText('desktop.debug.staging.restartApp', locale),
            cancelLabel: getDesktopText('desktop.debug.staging.cancel', locale)
        });
    }
    async confirmRestart(message, detail) {
        return await this.restartConfirmation.confirm(this.debugWindow, {
            message,
            detail
        });
    }
    openMainWindowDevTools() {
        const mainWindow = this.mainWindow;
        if (!mainWindow || mainWindow.isDestroyed()) {
            throw new Error('Main window is unavailable');
        }
        const debugWindow = this.debugWindow;
        if (debugWindow && !debugWindow.isDestroyed()) {
            debugWindow.close();
        }
        if (mainWindow.isMinimized()) {
            mainWindow.restore();
        }
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.openDevTools({
            activate: true,
            mode: 'undocked'
        });
    }
    reloadMainWindowPage() {
        const mainWindow = this.mainWindow;
        if (!mainWindow || mainWindow.isDestroyed()) {
            throw new Error('Main window is unavailable');
        }
        mainWindow.webContents.reload();
        if (mainWindow.isMinimized()) {
            mainWindow.restore();
        }
        mainWindow.show();
        mainWindow.focus();
    }
    async reloadMainWindow(url) {
        const mainWindow = this.mainWindow;
        if (!mainWindow || mainWindow.isDestroyed()) {
            throw new Error('Main window is unavailable');
        }
        await mainWindow.webContents.loadURL(url);
        mainWindow.show();
        mainWindow.focus();
    }
    show() {
        const currentWindow = this.debugWindow;
        if (currentWindow && !currentWindow.isDestroyed()) {
            currentWindow.show();
            currentWindow.focus();
            return;
        }
        const window = new external_electron_.BrowserWindow({
            autoHideMenuBar: this.configuration.platform !== 'darwin',
            backgroundColor: '#f4f2ed',
            height: (/* inlined export .DEBUG_WINDOW_HEIGHT */400),
            icon: this.assets.iconPath,
            minHeight: (/* inlined export .DEBUG_WINDOW_MIN_HEIGHT */360),
            minWidth: (/* inlined export .DEBUG_WINDOW_MIN_WIDTH */400),
            show: false,
            title: 'Debug Console',
            useContentSize: true,
            width: (/* inlined export .DEBUG_WINDOW_WIDTH */480),
            webPreferences: {
                contextIsolation: true,
                nodeIntegration: false,
                partition: DEBUG_SESSION_PARTITION,
                preload: this.assets.debugPreloadPath,
                sandbox: true,
                webSecurity: true,
                webviewTag: false
            }
        });
        this.debugWindow = window;
        window.webContents.setWindowOpenHandler(()=>({
                action: 'deny'
            }));
        window.webContents.on('will-navigate', (event)=>{
            event.preventDefault();
        });
        window.once('ready-to-show', ()=>{
            window.show();
            window.focus();
        });
        window.on('closed', ()=>{
            if (this.debugWindow === window) {
                this.debugWindow = undefined;
            }
        });
        window.loadFile(this.assets.debugPagePath).catch((error)=>{
            console.error('[desktop] failed to load debug page', error);
            if (!window.isDestroyed()) {
                window.show();
            }
        });
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellDebugWindow.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellDebugWindow.prototype, "configuration", void 0);
__decorate([
    inject(ShellDebugRestartConfirmation),
    __metadata("design:type", typeof ShellDebugRestartConfirmation === "undefined" ? Object : ShellDebugRestartConfirmation)
], ShellDebugWindow.prototype, "restartConfirmation", void 0);
ShellDebugWindow = __decorate([
    injectable()
], ShellDebugWindow);

;

export { ShellDebugWindow };
