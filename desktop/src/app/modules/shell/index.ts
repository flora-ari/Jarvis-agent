import { ContextedError } from '../../../../packages/utils/src/error';
import { DesktopDataReset } from '../data-reset/index';
import { ShellBrowserViewerWindow } from './modules/browser-viewer-window/index';
import { ShellAccountWindows } from './modules/account-windows/index';
import { ShellDebugPanel } from './modules/debug-panel/index';
import { ShellExternalBrowser } from './modules/external/index';
import { ShellLifecycle } from './modules/lifecycle/index';
import { ShellMenu } from './modules/menu/index';
import { ShellMeetingReminder } from './modules/meeting-reminder/index';
import { ShellReadiness } from './modules/readiness/index';
import { ShellRecordingCapsule } from './modules/recording-capsule/index';
import { ShellSurfaces } from './modules/surfaces/index';
import { ShellTray } from './modules/tray/index';
import { ShellWebContentsTrust } from './modules/trust/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';




















class DesktopShell {
    prepare() {
        this.readiness.prepare();
    }
    async whenReady() {
        await this.readiness.whenReady();
    }
    open() {
        this.openStep('menu_install', ()=>this.menu.install());
        this.openStep('lifecycle_install', ()=>this.lifecycle.install());
        this.openStep('main_window_open', ()=>this.surfaces.openMain('launch'));
    }
    openRuntimeError(error) {
        this.openStep('menu_install', ()=>this.menu.install());
        this.openStep('lifecycle_install', ()=>this.lifecycle.install());
        this.openStep('main_window_open', ()=>this.surfaces.openRuntimeError(error));
    }
    openStep(startupOperation, operation) {
        try {
            operation();
        } catch (cause) {
            throw new ContextedError('The desktop shell could not open a startup component.', {
                startupPhase: 'shell_open',
                startupOperation
            }, {
                cause
            });
        }
    }
    /** A failed launch retains only background diagnostics, without tray or activation UI. */ hideForCrashDiagnostics() {
        this.lifecycle.suspendForCrashDiagnostics();
    }
    /** Shell Adapter 入口：Web `shell.activate()` 与通知点击都经由这里。 */ activate() {
        this.surfaces.openMain('shell-activate');
    }
    openDeepLink(url) {
        this.surfaces.openDeepLink(url);
    }
    async launch() {
        await this.launchStep('shell_account_windows', async ()=>this.accountWindows.install());
        await this.launchStep('shell_lifecycle', async ()=>this.lifecycle.launch());
        await this.launchStep('shell_surfaces', async ()=>this.surfaces.launch());
        await this.launchStep('shell_recording_capsule', async ()=>this.recordingCapsule.install());
        await this.launchStep('shell_tray', async ()=>this.tray.prepare());
    }
    async launchStep(phase, operation) {
        try {
            await operation();
        } catch (error) {
            throw new ContextedError('The desktop shell could not initialize a required startup component.', {
                startupPhase: phase
            }, {
                cause: error
            });
        }
    }
    /** Reminder snapshots require the Account, Features, and Preferences owners to be initialized. */ async startMeetingReminders() {
        await this.meetingReminder.install();
    }
    /** The capsule avatar follows the Account owner, which is only readable after launch. */ async startRecordingCapsuleAccount() {
        await this.recordingCapsule.observeAccount();
    }
    async dismiss(surface) {
        this.surfaces.dismiss(surface);
    }
    async openExternal(url) {
        await this.externalBrowser.open(url);
    }
    quit() {
        this.lifecycle.quit();
    }
    async resetApplication() {
        return await this.dataReset.requestReset();
    }
    async setSize(surface, params) {
        return this.surfaces.setSize(surface, params);
    }
    projectToAppShell(webContentsId, rect) {
        return this.surfaces.projectToAppShell(webContentsId, rect);
    }
    async setResizeConstraint(surface, webContentsId, params) {
        if (surface !== (/* inlined export .ClientRuntimeSurface.BrowserViewer */"browser-viewer")) {
            return false;
        }
        return this.browserViewerWindows.setResizeConstraint(webContentsId, params);
    }
    async animateSize(surface, params) {
        return this.surfaces.animateSize(surface, params);
    }
    async prepareSize(surface, params) {
        return this.surfaces.prepareSize(surface, params);
    }
    openDebugPanel() {
        this.debugPanel.show();
    }
    subscribe(eventName, listener) {
        return this.surfaces.subscribe(eventName, listener);
    }
    resolveSurface(sender) {
        return this.trust.resolveSurface(sender);
    }
}
__decorate([
    inject(DesktopDataReset),
    __metadata("design:type", typeof DesktopDataReset === "undefined" ? Object : DesktopDataReset)
], DesktopShell.prototype, "dataReset", void 0);
__decorate([
    inject(ShellBrowserViewerWindow),
    __metadata("design:type", typeof ShellBrowserViewerWindow === "undefined" ? Object : ShellBrowserViewerWindow)
], DesktopShell.prototype, "browserViewerWindows", void 0);
__decorate([
    inject(ShellAccountWindows),
    __metadata("design:type", typeof ShellAccountWindows === "undefined" ? Object : ShellAccountWindows)
], DesktopShell.prototype, "accountWindows", void 0);
__decorate([
    inject(ShellDebugPanel),
    __metadata("design:type", typeof ShellDebugPanel === "undefined" ? Object : ShellDebugPanel)
], DesktopShell.prototype, "debugPanel", void 0);
__decorate([
    inject(ShellExternalBrowser),
    __metadata("design:type", typeof ShellExternalBrowser === "undefined" ? Object : ShellExternalBrowser)
], DesktopShell.prototype, "externalBrowser", void 0);
__decorate([
    inject(ShellLifecycle),
    __metadata("design:type", typeof ShellLifecycle === "undefined" ? Object : ShellLifecycle)
], DesktopShell.prototype, "lifecycle", void 0);
__decorate([
    inject(ShellMenu),
    __metadata("design:type", typeof ShellMenu === "undefined" ? Object : ShellMenu)
], DesktopShell.prototype, "menu", void 0);
__decorate([
    inject(ShellMeetingReminder),
    __metadata("design:type", typeof ShellMeetingReminder === "undefined" ? Object : ShellMeetingReminder)
], DesktopShell.prototype, "meetingReminder", void 0);
__decorate([
    inject(ShellReadiness),
    __metadata("design:type", typeof ShellReadiness === "undefined" ? Object : ShellReadiness)
], DesktopShell.prototype, "readiness", void 0);
__decorate([
    inject(ShellRecordingCapsule),
    __metadata("design:type", typeof ShellRecordingCapsule === "undefined" ? Object : ShellRecordingCapsule)
], DesktopShell.prototype, "recordingCapsule", void 0);
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], DesktopShell.prototype, "surfaces", void 0);
__decorate([
    inject(ShellTray),
    __metadata("design:type", typeof ShellTray === "undefined" ? Object : ShellTray)
], DesktopShell.prototype, "tray", void 0);
__decorate([
    inject(ShellWebContentsTrust),
    __metadata("design:type", typeof ShellWebContentsTrust === "undefined" ? Object : ShellWebContentsTrust)
], DesktopShell.prototype, "trust", void 0);
DesktopShell = __decorate([
    injectable()
], DesktopShell);

;

export { DesktopShell };
