import { DesktopConfiguration } from '../../../configuration/index';
import { ShellSurfaces } from '../surfaces/index';
import { ShellQuitState } from '../quit-state/index';
import { ShellTray } from '../tray/index';
import { ShellUpdateLifecycle } from './modules/update/index';
import { ShellUpdatePresentation } from '../update/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ShellLifecycle {
    async launch() {
        await this.update.launch();
        await this.updatePresentation.launch();
    }
    install() {
        if (this.installed) {
            return;
        }
        const application = this.configuration.application;
        application.on('activate', (_event, hasVisibleWindows)=>{
            if (this.suspended) {
                return;
            }
            // macOS 仅在 Dock/Finder/launcher 的 reopen 时触发；带上可见窗口状态便于区分场景。
            this.surfaces.openMain(hasVisibleWindows ? 'app-activate-visible' : 'app-activate-hidden');
        });
        application.on('did-become-active', ()=>{
            if (!this.suspended) {
                this.surfaces.routeNotificationDemoActivation();
            }
        });
        application.on('window-all-closed', ()=>{
            if (this.quitState.isQuitting && !this.suspended) {
                application.quit();
            }
        // Otherwise the tray owns the application lifetime after the last window closes.
        });
        application.on('before-quit', ()=>{
            this.quitState.begin();
        });
        application.on('will-quit', ()=>{
            this.tray.destroy();
            this.surfaces.destroy();
        });
        this.tray.install();
        this.installed = true;
    }
    quit() {
        this.quitState.begin();
        this.configuration.application.quit();
    }
    suspendForCrashDiagnostics() {
        this.suspended = true;
        this.quitState.begin();
        this.tray.destroy();
    }
    constructor(){
        this.installed = false;
        this.suspended = false;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellLifecycle.prototype, "configuration", void 0);
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], ShellLifecycle.prototype, "surfaces", void 0);
__decorate([
    inject(ShellQuitState),
    __metadata("design:type", typeof ShellQuitState === "undefined" ? Object : ShellQuitState)
], ShellLifecycle.prototype, "quitState", void 0);
__decorate([
    inject(ShellTray),
    __metadata("design:type", typeof ShellTray === "undefined" ? Object : ShellTray)
], ShellLifecycle.prototype, "tray", void 0);
__decorate([
    inject(ShellUpdateLifecycle),
    __metadata("design:type", typeof ShellUpdateLifecycle === "undefined" ? Object : ShellUpdateLifecycle)
], ShellLifecycle.prototype, "update", void 0);
__decorate([
    inject(ShellUpdatePresentation),
    __metadata("design:type", typeof ShellUpdatePresentation === "undefined" ? Object : ShellUpdatePresentation)
], ShellLifecycle.prototype, "updatePresentation", void 0);
ShellLifecycle = __decorate([
    injectable()
], ShellLifecycle);

;

export { ShellLifecycle };
