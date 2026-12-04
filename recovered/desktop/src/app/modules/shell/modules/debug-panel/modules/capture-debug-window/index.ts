import { CAPTURE_DEBUG_SESSION_PARTITION } from './consts';
import { DesktopAssets } from '../../../../../assets/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellCaptureDebugWindow {
    get available() {
        return true;
    }
    close() {
        const window = this.debugWindow;
        if (window && !window.isDestroyed()) {
            window.close();
        }
    }
    isTrustedSender(event) {
        const window = this.debugWindow;
        if (!window || window.isDestroyed()) {
            return false;
        }
        const { sender, senderFrame } = event;
        return sender === window.webContents && senderFrame === sender.mainFrame;
    }
    publish(channel, event) {
        const window = this.debugWindow;
        if (!this.subscribedChannels.has(channel) || !window || window.isDestroyed()) {
            return false;
        }
        try {
            window.webContents.send(channel, event);
            return true;
        } catch  {
            this.subscribedChannels.delete(channel);
            return false;
        }
    }
    setRendererSubscribed(channel, subscribed) {
        if (subscribed) {
            this.subscribedChannels.add(channel);
            return;
        }
        this.subscribedChannels.delete(channel);
    }
    setClosedHandler(channel, handler) {
        this.closedHandlers.set(channel, handler);
    }
    async show() {
        const currentWindow = this.debugWindow;
        if (currentWindow && !currentWindow.isDestroyed()) {
            currentWindow.show();
            currentWindow.focus();
            return;
        }
        const window = new external_electron_.BrowserWindow({
            autoHideMenuBar: false,
            backgroundColor: '#fff',
            height: (/* inlined export .CAPTURE_DEBUG_WINDOW_HEIGHT */760),
            icon: this.assets.iconPath,
            minHeight: (/* inlined export .CAPTURE_DEBUG_WINDOW_MIN_HEIGHT */600),
            minWidth: (/* inlined export .CAPTURE_DEBUG_WINDOW_MIN_WIDTH */900),
            show: false,
            title: 'Desktop Capture Debug',
            useContentSize: true,
            width: (/* inlined export .CAPTURE_DEBUG_WINDOW_WIDTH */1200),
            webPreferences: {
                contextIsolation: true,
                nodeIntegration: false,
                partition: CAPTURE_DEBUG_SESSION_PARTITION,
                preload: this.assets.captureDebugPreloadPath,
                sandbox: true,
                webSecurity: true,
                webviewTag: false
            }
        });
        this.debugWindow = window;
        this.subscribedChannels.clear();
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
            if (this.debugWindow !== window) {
                return;
            }
            this.debugWindow = undefined;
            this.subscribedChannels.clear();
            for (const handler of this.closedHandlers.values()){
                handler();
            }
        });
        try {
            await window.loadFile(this.assets.captureDebugPagePath);
        } catch (error) {
            console.error('[desktop] failed to load Desktop Capture debug page', error);
            if (!window.isDestroyed()) {
                window.show();
            }
        }
    }
    constructor(){
        this.subscribedChannels = new Set();
        this.closedHandlers = new Map();
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellCaptureDebugWindow.prototype, "assets", void 0);
ShellCaptureDebugWindow = __decorate([
    injectable()
], ShellCaptureDebugWindow);

;

export { ShellCaptureDebugWindow };
