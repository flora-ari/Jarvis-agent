import { stripLegacyBrowserTabHandoffParams } from '../../../../../consts/deep-link';
import { ShellBrowserViewerWindow } from '../browser-viewer-window/index';
import { ShellDeepLinkNavigation } from './modules/deep-link-navigation/index';
import { ShellDiagnostics } from '../diagnostics/index';
import { DesktopDemoServices } from '../../../demo-services/index';
import { ShellQuickChat } from './modules/quick-chat/index';
import { ShellMainWindow } from './modules/main-window/index';
import { ShellSettingsNavigation } from './modules/settings-navigation/index';
import { ShellSettingsWindow } from '../settings-window/index';
import { ShellWindowChrome } from '../window-chrome/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
















class ShellSurfaces {
    async launch() {
        this.windowChrome.prepare();
        try {
            await this.mainWindow.install();
            await this.quickChat.install();
        } catch (error) {
            this.mainWindow.destroy();
            throw error;
        }
    }
    /**
   * `reason` 标识是谁要求打开主窗口（OS activate、托盘、菜单、Web activate 等），
   * 随排障日志一起落盘，用于回溯"主窗口为何弹出"。
   */ openMain(reason) {
        if (this.demoServices.current?.notificationDemo.chatLandingRequested && (reason === 'launch' || reason.startsWith('app-activate-'))) {
            this.openNotificationChat();
            return;
        }
        this.diagnostics.record('desktop_main_window_open_requested', {
            reason
        });
        this.quickChat.hide('open-main');
        this.prepareQuickChat();
    }
    openRuntimeError(error) {
        this.quickChat.hide('web-runtime-failed');
        this.presentRuntimeError(error);
    }
    async presentRuntimeError(error) {
        try {
            await this.mainWindow.openRuntimeError(error);
        } catch  {
            this.diagnostics.reportFault('desktop_runtime_error_page_failed');
        }
    }
    routeNotificationDemoActivation() {
        if (this.demoServices.current?.notificationDemo.chatLandingRequested) {
            this.openNotificationChat();
        }
    }
    openNotificationChat() {
        const now = Date.now();
        if (now - this.lastNotificationChatActivation < 1000) {
            return;
        }
        this.lastNotificationChatActivation = now;
        this.diagnostics.record('desktop_main_window_open_requested', {
            reason: 'notification-demo-activation'
        });
        this.quickChat.hide('notification-demo-activation');
        this.presentNotificationChat();
    }
    openDeepLink(url) {
        this.diagnostics.record('desktop_main_window_open_requested', {
            reason: 'deep-link'
        });
        this.quickChat.hide('deep-link');
        this.presentDeepLink(stripLegacyBrowserTabHandoffParams(url));
    }
    openSettings() {
        this.diagnostics.record('desktop_main_window_open_requested', {
            reason: 'settings'
        });
        this.quickChat.hide('settings');
        this.presentSettings();
    }
    openTodayDemo() {
        this.quickChat.hide('today-demo');
        this.presentTodayDemo();
    }
    openNotificationDemo() {
        this.quickChat.hide('notification-demo');
        this.presentNotificationDemo();
    }
    subscribe(eventName, listener) {
        if (eventName === 'deepLinkRequested') {
            return this.deepLinkNavigation.subscribe('deepLinkRequested', listener);
        }
        return this.settingsNavigation.subscribe('settingsRequested', listener);
    }
    toggleQuickChat() {
        this.quickChat.toggle();
    }
    exitMainFullScreen(window) {
        this.mainWindow.exitFullScreen(window);
    }
    dismiss(surface) {
        this.diagnostics.record('desktop_surface_dismiss_requested', {
            surface
        });
        if (surface === (/* inlined export .ClientRuntimeSurface.SettingsPanel */"settings-panel")) {
            this.settingsWindow.close();
            return;
        }
        if (surface === (/* inlined export .ClientRuntimeSurface.BrowserViewer */"browser-viewer")) {
            this.browserViewerWindow.close();
            return;
        }
        if (surface === (/* inlined export .ClientRuntimeSurface.QuickChat */"quick-chat")) {
            this.quickChat.hide('web-dismiss');
            return;
        }
        if (surface === (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            this.mainWindow.hide();
        }
    }
    projectToAppShell(webContentsId, rect) {
        return this.settingsWindow.projectTo(webContentsId, rect, this.mainWindow.current);
    }
    setSize(surface, params) {
        if (surface === (/* inlined export .ClientRuntimeSurface.QuickChat */"quick-chat")) {
            return this.quickChat.setSize(params);
        }
        if (surface === (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            return this.mainWindow.setSize(params);
        }
        return false;
    }
    /** Only the main application surface animates its width; Quick Chat keeps its frame. */ async animateSize(surface, params) {
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            return 'unavailable';
        }
        return this.mainWindow.animateSize(params);
    }
    /** Only the main application surface prepares to grow; Quick Chat keeps its frame. */ prepareSize(surface, params) {
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            return false;
        }
        return this.mainWindow.prepareSize(params);
    }
    destroy() {
        this.browserViewerWindow.close();
        this.settingsWindow.destroy();
        this.mainWindow.destroy();
        this.quickChat.destroy();
    }
    async prepareQuickChat() {
        try {
            const loaded = await this.mainWindow.open();
            if (loaded) {
                this.quickChat.prewarm();
            }
        } catch (error) {
            console.error('[desktop] failed to prepare quick chat', error);
        }
    }
    async presentSettings() {
        try {
            const loaded = await this.mainWindow.open();
            if (!loaded) {
                return;
            }
            this.quickChat.prewarm();
            this.settingsNavigation.request();
        } catch (error) {
            console.error('[desktop] failed to present Settings', error);
        }
    }
    async presentTodayDemo() {
        try {
            await this.mainWindow.openTodayDemo();
        } catch  {
            this.diagnostics.reportFault('desktop_today_demo_navigation_failed');
        }
    }
    async presentNotificationDemo() {
        try {
            await this.mainWindow.openNotificationDemo();
        } catch  {
            this.diagnostics.reportFault('desktop_notification_demo_navigation_failed');
        }
    }
    async presentNotificationChat() {
        try {
            const loaded = await this.mainWindow.open();
            if (!loaded) {
                return;
            }
            this.quickChat.prewarm();
            this.deepLinkNavigation.request('today://home?tab=chat');
        } catch  {
            this.diagnostics.reportFault('desktop_notification_demo_navigation_failed');
        }
    }
    async presentDeepLink(url) {
        try {
            const loaded = await this.mainWindow.open();
            if (!loaded) {
                return;
            }
            this.quickChat.prewarm();
            this.deepLinkNavigation.request(url);
        } catch (error) {
            console.error('[desktop] failed to present a deep link', error);
        }
    }
    constructor(){
        this.lastNotificationChatActivation = 0;
    }
}
__decorate([
    inject(ShellBrowserViewerWindow),
    __metadata("design:type", typeof ShellBrowserViewerWindow === "undefined" ? Object : ShellBrowserViewerWindow)
], ShellSurfaces.prototype, "browserViewerWindow", void 0);
__decorate([
    inject(ShellDeepLinkNavigation),
    __metadata("design:type", typeof ShellDeepLinkNavigation === "undefined" ? Object : ShellDeepLinkNavigation)
], ShellSurfaces.prototype, "deepLinkNavigation", void 0);
__decorate([
    inject(ShellDiagnostics),
    __metadata("design:type", typeof ShellDiagnostics === "undefined" ? Object : ShellDiagnostics)
], ShellSurfaces.prototype, "diagnostics", void 0);
__decorate([
    inject(DesktopDemoServices),
    __metadata("design:type", typeof DesktopDemoServices === "undefined" ? Object : DesktopDemoServices)
], ShellSurfaces.prototype, "demoServices", void 0);
__decorate([
    inject(ShellQuickChat),
    __metadata("design:type", typeof ShellQuickChat === "undefined" ? Object : ShellQuickChat)
], ShellSurfaces.prototype, "quickChat", void 0);
__decorate([
    inject(ShellMainWindow),
    __metadata("design:type", typeof ShellMainWindow === "undefined" ? Object : ShellMainWindow)
], ShellSurfaces.prototype, "mainWindow", void 0);
__decorate([
    inject(ShellSettingsNavigation),
    __metadata("design:type", typeof ShellSettingsNavigation === "undefined" ? Object : ShellSettingsNavigation)
], ShellSurfaces.prototype, "settingsNavigation", void 0);
__decorate([
    inject(ShellSettingsWindow),
    __metadata("design:type", typeof ShellSettingsWindow === "undefined" ? Object : ShellSettingsWindow)
], ShellSurfaces.prototype, "settingsWindow", void 0);
__decorate([
    inject(ShellWindowChrome),
    __metadata("design:type", typeof ShellWindowChrome === "undefined" ? Object : ShellWindowChrome)
], ShellSurfaces.prototype, "windowChrome", void 0);
ShellSurfaces = __decorate([
    injectable()
], ShellSurfaces);

;

export { ShellSurfaces };
