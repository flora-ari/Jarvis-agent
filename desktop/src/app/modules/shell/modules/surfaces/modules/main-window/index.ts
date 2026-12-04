import { ShellMainWindowAccountState } from './modules/account-state/index';
import { ShellMainWindowHost } from './modules/host/index';
import { ShellMainWindowNavigation } from './modules/navigation/index';
import { ShellWebContext } from '../../../web-context/index';
import { DesktopDemoServices } from '../../../../../demo-services/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class ShellMainWindow {
    get current() {
        return this.host.current;
    }
    install() {
        return this.account.install();
    }
    async open() {
        return await this.openAt();
    }
    async openRuntimeError(error) {
        this.runtimeFailure = {
            error
        };
        await this.openAt();
    }
    async openAt(destination) {
        if (this.runtimeFailure) {
            if (this.host.activate()) {
                return false;
            }
            const window = this.host.create(this.account.consume(), true);
            this.loadResult = this.navigation.loadRuntimeError(window, this.runtimeFailure.error);
            return await this.loadResult;
        }
        if (this.host.activate()) {
            const loadResult = this.loadResult;
            if (loadResult && !await loadResult && !destination) {
                return false;
            }
            if (!destination) {
                return true;
            }
            const window = this.host.current;
            if (!window) {
                return false;
            }
            const result = this.navigation.load(window, destination);
            this.loadResult = result;
            return await result;
        }
        const window = this.host.create(this.account.consume());
        const context = this.webContext.current;
        const target = destination ?? (this.demoServices.current?.notificationDemo.chatLandingRequested ? new URL('/chat', context.webOrigin).href : this.demoServices.current?.todayDemo.startupRequested ? new URL('/today-demo', context.webOrigin).href : context.webUrl);
        const loadResult = this.navigation.load(window, target);
        this.loadResult = loadResult;
        return await loadResult;
    }
    activate() {
        return this.host.activate();
    }
    async openTodayDemo() {
        await this.openAt(new URL('/today-demo?manage=1', this.webContext.current.webOrigin).href);
    }
    async openNotificationDemo() {
        await this.openAt(new URL('/notifications-demo', this.webContext.current.webOrigin).href);
    }
    hide() {
        this.host.hide();
    }
    suppressHiddenApplicationRestore() {
        this.host.suppressHiddenApplicationRestore();
    }
    exitFullScreen(window) {
        this.host.exitFullScreen(window);
    }
    setSize(params) {
        return this.host.setSize(params);
    }
    animateSize(params) {
        return this.host.animateSize(params);
    }
    prepareSize(params) {
        return this.host.prepareSize(params);
    }
    destroy() {
        this.account.destroy();
    }
}
__decorate([
    inject(ShellMainWindowAccountState),
    __metadata("design:type", typeof ShellMainWindowAccountState === "undefined" ? Object : ShellMainWindowAccountState)
], ShellMainWindow.prototype, "account", void 0);
__decorate([
    inject(ShellMainWindowHost),
    __metadata("design:type", typeof ShellMainWindowHost === "undefined" ? Object : ShellMainWindowHost)
], ShellMainWindow.prototype, "host", void 0);
__decorate([
    inject(ShellMainWindowNavigation),
    __metadata("design:type", typeof ShellMainWindowNavigation === "undefined" ? Object : ShellMainWindowNavigation)
], ShellMainWindow.prototype, "navigation", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellMainWindow.prototype, "webContext", void 0);
__decorate([
    inject(DesktopDemoServices),
    __metadata("design:type", typeof DesktopDemoServices === "undefined" ? Object : DesktopDemoServices)
], ShellMainWindow.prototype, "demoServices", void 0);
ShellMainWindow = __decorate([
    injectable()
], ShellMainWindow);

;

export { ShellMainWindow };
