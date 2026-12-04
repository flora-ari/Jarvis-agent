import { MEETING_REMINDER_MENU_WINDOW_OPTIONS } from './consts';
import { meetingReminderMenuBounds } from './utils';
import { MEETING_REMINDER_MENU_BACKDROP } from './consts';
import { MEETING_REMINDER_MENU_CHANNEL } from '../../../../../../../../../modules/meeting-reminder-menu-api/index';
import { DesktopAssets } from '../../../../../../../assets/index';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import { ShellWindowChrome } from '../../../../../window-chrome/index';
import { ShellMeetingReminderMenuAnimation } from './modules/animation/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class ShellMeetingReminderMenuWindow {
    async show(parent) {
        this.close();
        if (parent.isDestroyed() || !parent.isVisible()) {
            return false;
        }
        const id = ++this.requestId;
        let resolve;
        const result = new Promise((complete)=>{
            resolve = complete;
        });
        try {
            const bounds = parent.getBounds();
            const { workArea } = external_electron_.screen.getDisplayMatching(bounds);
            // Each menu is a transient resource; the provider owns its entire lifetime.
            const window = new external_electron_.BrowserWindow({
                ...MEETING_REMINDER_MENU_WINDOW_OPTIONS,
                ...meetingReminderMenuBounds(bounds, workArea),
                parent,
                webPreferences: {
                    backgroundThrottling: false,
                    contextIsolation: true,
                    nodeIntegration: false,
                    partition: 'today-desktop-meeting-reminder-menu',
                    preload: this.assets.meetingReminderMenuPreloadPath,
                    sandbox: true,
                    spellcheck: false,
                    webSecurity: true,
                    webviewTag: false
                }
            });
            const request = {
                id,
                parent,
                window,
                resolve,
                cleanup: [],
                closing: false,
                nativeBackdrop: false,
                timer: undefined
            };
            this.active = request;
            this.install(request);
            try {
                request.nativeBackdrop = this.chrome.applyRoundedBackdrops(window, [
                    {
                        ...MEETING_REMINDER_MENU_BACKDROP,
                        cornerRadius: (/* inlined export .MEETING_REMINDER_MENU_CORNER_RADIUS */20)
                    }
                ]);
            } catch  {
            // Unsupported native material leaves the menu's opaque renderer fallback intact.
            }
            request.timer = setTimeout(()=>this.finish(request, false), (/* inlined export .MEETING_REMINDER_MENU_READY_TIMEOUT_MS */5000));
            request.timer.unref();
            this.load(request);
        } catch  {
            if (this.active?.id === id) {
                this.finish(this.active, false);
            } else {
                resolve(false);
            }
        }
        return await result;
    }
    close() {
        if (this.active) {
            this.finish(this.active, false);
        }
    }
    install(request) {
        const { parent, window } = request;
        const close = ()=>this.finish(request, false);
        const dismiss = ()=>this.finish(request, false, true);
        const prevent = (event)=>event.preventDefault();
        const ipc = this.configuration.ipc;
        ipc.handle(MEETING_REMINDER_MENU_CHANNEL, (event, action, id)=>this.handleAction(request, event, action, id));
        request.cleanup.push(()=>ipc.removeHandler(MEETING_REMINDER_MENU_CHANNEL));
        window.setMenu(null);
        window.webContents.setWindowOpenHandler(()=>({
                action: 'deny'
            }));
        window.webContents.on('will-navigate', prevent);
        window.webContents.on('will-frame-navigate', prevent);
        window.webContents.on('will-redirect', prevent);
        window.webContents.on('render-process-gone', close);
        window.webContents.on('before-input-event', (event, input)=>{
            if (input.type === 'keyDown' && input.key === 'Escape') {
                event.preventDefault();
                dismiss();
            }
        });
        window.webContents.on('cursor-changed', (_event, type)=>{
            this.chrome.setCursor(window, type === 'hand');
        });
        window.on('will-move', prevent);
        window.on('will-resize', prevent);
        window.on('blur', dismiss);
        window.on('closed', close);
        parent.on('hide', close);
        request.cleanup.push(()=>parent.removeListener('hide', close));
        parent.on('closed', close);
        request.cleanup.push(()=>parent.removeListener('closed', close));
        parent.on('move', close);
        request.cleanup.push(()=>parent.removeListener('move', close));
        parent.on('resize', close);
        request.cleanup.push(()=>parent.removeListener('resize', close));
        parent.webContents.on('render-process-gone', close);
        request.cleanup.push(()=>parent.webContents.removeListener('render-process-gone', close));
        external_electron_.screen.on('display-removed', close);
        external_electron_.screen.on('display-metrics-changed', close);
        request.cleanup.push(()=>{
            external_electron_.screen.removeListener('display-removed', close);
            external_electron_.screen.removeListener('display-metrics-changed', close);
        });
    }
    observeOutsideClicks(request) {
        const dismiss = ()=>this.finish(request, false, true);
        const observe = (outside)=>{
            if (outside === request.window || outside.isDestroyed()) {
                return;
            }
            const onMouse = (event, mouse)=>{
                if (request.closing || mouse.type !== 'mouseDown') {
                    return;
                }
                // Treat a click back on the reminder as dismissal, so its toggle cannot reopen it.
                if (outside === request.parent) {
                    event.preventDefault();
                }
                dismiss();
            };
            outside.webContents.on('before-mouse-event', onMouse);
            request.cleanup.push(()=>outside.webContents.removeListener('before-mouse-event', onMouse));
        };
        // The main window is a `BaseWindow` hosting a view, so enumerate every
        // window and keep the ones that carry web contents.
        for (const outside of external_electron_.BaseWindow.getAllWindows()){
            if ('webContents' in outside) {
                observe(outside);
            }
        }
        const onCreated = (_event, outside)=>observe(outside);
        external_electron_.app.on('browser-window-created', onCreated);
        request.cleanup.push(()=>external_electron_.app.removeListener('browser-window-created', onCreated));
        // Nonactivating macOS panels do not reliably blur when another app receives a click.
        request.cleanup.push(this.chrome.onPointerDownOutside(request.window, dismiss));
    }
    handleAction(request, event, action, id) {
        const { window, parent } = request;
        if (this.active !== request || request.closing || window.isDestroyed() || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) {
            throw new Error('Rejected untrusted meeting reminder menu sender');
        }
        if (action === 'get') {
            return {
                requestId: request.id,
                nativeBackdrop: request.nativeBackdrop
            };
        }
        if (typeof id !== 'number' || !Number.isSafeInteger(id) || id !== request.id) {
            throw new Error('The meeting reminder menu has expired');
        }
        if (parent.isDestroyed() || !parent.isVisible()) {
            this.finish(request, false);
            return false;
        }
        if (action === 'ready') {
            clearTimeout(request.timer);
            request.timer = undefined;
            if (!window.isVisible()) {
                try {
                    if (this.configuration.platform !== 'linux') {
                        window.setOpacity(0);
                    }
                    window.showInactive();
                    if (this.active !== request) {
                        return false;
                    }
                    // Only this explicitly opened panel takes key focus; closing never focuses its parent.
                    window.focus();
                    if (this.active !== request || request.closing) {
                        return false;
                    }
                    this.observeOutsideClicks(request);
                    this.animation.show(window, ()=>this.finish(request, false));
                } catch  {
                    this.finish(request, false);
                    return false;
                }
            }
            return this.active === request;
        }
        if (action === 'close') {
            this.finish(request, false, true);
            return;
        }
        if (action === 'open-settings' && window.isVisible()) {
            this.finish(request, true, true);
            return;
        }
        throw new Error('Invalid meeting reminder menu action');
    }
    async load(request) {
        try {
            await request.window.loadFile(this.assets.meetingReminderMenuPagePath);
        } catch  {
            this.finish(request, false);
        }
    }
    finish(request, selected, animate = false) {
        if (this.active !== request) {
            return;
        }
        if (request.closing && animate) {
            return;
        }
        request.closing = true;
        clearTimeout(request.timer);
        if (animate && !request.window.isDestroyed() && request.window.isVisible()) {
            try {
                request.window.setIgnoreMouseEvents(true);
                this.animation.hide(request.window, ()=>this.destroy(request, selected));
                return;
            } catch  {
            // If the native animation cannot start, dismiss immediately.
            }
        }
        this.destroy(request, selected);
    }
    destroy(request, selected) {
        if (this.active !== request) {
            return;
        }
        this.active = undefined;
        this.animation.cancel(request.window);
        for (const cleanup of request.cleanup.splice(0)){
            try {
                cleanup();
            } catch  {
            // Parent destruction must not leave the remaining observers installed.
            }
        }
        try {
            if (!request.window.isDestroyed()) {
                try {
                    this.chrome.setCursor(request.window, false);
                } finally{
                    request.window.destroy();
                }
            }
        } catch  {
        // Native teardown can race application shutdown; the caller must still settle.
        } finally{
            request.resolve(selected);
        }
    }
    constructor(){
        this.requestId = 0;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellMeetingReminderMenuWindow.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellMeetingReminderMenuWindow.prototype, "configuration", void 0);
__decorate([
    inject(ShellWindowChrome),
    __metadata("design:type", typeof ShellWindowChrome === "undefined" ? Object : ShellWindowChrome)
], ShellMeetingReminderMenuWindow.prototype, "chrome", void 0);
__decorate([
    inject(ShellMeetingReminderMenuAnimation),
    __metadata("design:type", typeof ShellMeetingReminderMenuAnimation === "undefined" ? Object : ShellMeetingReminderMenuAnimation)
], ShellMeetingReminderMenuWindow.prototype, "animation", void 0);
ShellMeetingReminderMenuWindow = __decorate([
    injectable()
], ShellMeetingReminderMenuWindow);

;

export { ShellMeetingReminderMenuWindow };
