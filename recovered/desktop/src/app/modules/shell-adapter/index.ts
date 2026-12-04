import { ShellApplicationPresence } from '../application-presence/index';
import { ShellNotificationAgent } from '../notification-agent/index';
import { DesktopApplicationRestart } from '../application-restart/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class DesktopShellAdapter {
    attach(shell) {
        if (this._shell) {
            throw new Error('Desktop shell is already attached');
        }
        this._shell = shell;
    }
    activate() {
        this.shell.activate();
    }
    async clearSystemBadge() {
        return this.notificationAgent.clearBadge();
    }
    projectToAppShell(webContentsId, rect) {
        return this.shell.projectToAppShell(webContentsId, rect);
    }
    async dismiss(surface) {
        await this.shell.dismiss(surface);
    }
    isForeground() {
        return this.applicationPresence.isForeground();
    }
    isFocused() {
        return this.applicationPresence.isFocused();
    }
    isPresent() {
        return this.applicationPresence.isPresent();
    }
    openConsole() {
        this.shell.openDebugPanel();
    }
    async openExternal(url) {
        await this.shell.openExternal(url);
    }
    quit() {
        this.shell.quit();
    }
    async restart() {
        await this.applicationRestart.restart();
    }
    async reset() {
        return await this.shell.resetApplication();
    }
    resolveSurface(sender) {
        return this.shell.resolveSurface(sender);
    }
    async setSize(surface, params) {
        return this.shell.setSize(surface, params);
    }
    async setResizeConstraint(surface, webContentsId, params) {
        return this.shell.setResizeConstraint(surface, webContentsId, params);
    }
    async animateSize(surface, params) {
        return this.shell.animateSize(surface, params);
    }
    async prepareSize(surface, params) {
        return this.shell.prepareSize(surface, params);
    }
    subscribe(eventName, listener) {
        if (eventName === 'foregroundChanged') {
            return this.applicationPresence.subscribe('foregroundChanged', listener);
        }
        if (eventName === 'focusChanged') {
            return this.applicationPresence.subscribe('focusChanged', listener);
        }
        if (eventName === 'presenceChanged') {
            return this.applicationPresence.subscribe('changed', listener);
        }
        if (eventName === 'deepLinkRequested') {
            return this.shell.subscribe('deepLinkRequested', listener);
        }
        return this.shell.subscribe('settingsRequested', listener);
    }
    get shell() {
        const shell = this._shell;
        if (!shell) {
            throw new Error('Desktop shell is not attached');
        }
        return shell;
    }
}
__decorate([
    inject(ShellApplicationPresence),
    __metadata("design:type", typeof ShellApplicationPresence === "undefined" ? Object : ShellApplicationPresence)
], DesktopShellAdapter.prototype, "applicationPresence", void 0);
__decorate([
    inject(ShellNotificationAgent),
    __metadata("design:type", typeof ShellNotificationAgent === "undefined" ? Object : ShellNotificationAgent)
], DesktopShellAdapter.prototype, "notificationAgent", void 0);
__decorate([
    inject(DesktopApplicationRestart),
    __metadata("design:type", typeof DesktopApplicationRestart === "undefined" ? Object : DesktopApplicationRestart)
], DesktopShellAdapter.prototype, "applicationRestart", void 0);
DesktopShellAdapter = __decorate([
    injectable()
], DesktopShellAdapter);

;

export { DesktopShellAdapter };
