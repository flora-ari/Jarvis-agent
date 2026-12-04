import { ShellMainWindowHost } from '../shell/modules/surfaces/modules/main-window/modules/host/index';
import { ShellWebContentsTrust } from '../shell/modules/trust/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class DesktopStartupReadiness {
    get isReady() {
        return this.ready !== undefined;
    }
    onReady(listener) {
        if (this.ready) {
            listener(this.ready);
        } else {
            this.listeners.add(listener);
        }
        return ()=>{
            this.listeners.delete(listener);
        };
    }
    reportReady(surface, webContentsId) {
        if (this.ready) {
            return;
        }
        const window = this.host.current;
        if (!window || window.isDestroyed() || !window.isVisible() || window.isMinimized() || window.webContents.id !== webContentsId || this.trust.resolveSurface(window.webContents) !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            return;
        }
        this.ready = surface;
        for (const listener of this.listeners){
            try {
                listener(surface);
            } catch  {
            // A best-effort telemetry consumer must not prevent the other receipts.
            }
        }
        this.listeners.clear();
    }
    constructor(){
        this.listeners = new Set();
    }
}
__decorate([
    inject(ShellMainWindowHost),
    __metadata("design:type", typeof ShellMainWindowHost === "undefined" ? Object : ShellMainWindowHost)
], DesktopStartupReadiness.prototype, "host", void 0);
__decorate([
    inject(ShellWebContentsTrust),
    __metadata("design:type", typeof ShellWebContentsTrust === "undefined" ? Object : ShellWebContentsTrust)
], DesktopStartupReadiness.prototype, "trust", void 0);
DesktopStartupReadiness = __decorate([
    injectable()
], DesktopStartupReadiness);

;

export { DesktopStartupReadiness };
