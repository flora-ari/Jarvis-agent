import { ShellTrayHost } from './modules/host/index';
import { ShellTrayState } from './modules/state/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellTray {
    async prepare() {
        if (!this.host.requiresStatePreparation) {
            return;
        }
        await this.state.prepare();
    }
    install() {
        this.host.install();
    }
    destroy() {
        this.state.destroy();
        this.host.destroy();
    }
}
__decorate([
    inject(ShellTrayHost),
    __metadata("design:type", typeof ShellTrayHost === "undefined" ? Object : ShellTrayHost)
], ShellTray.prototype, "host", void 0);
__decorate([
    inject(ShellTrayState),
    __metadata("design:type", typeof ShellTrayState === "undefined" ? Object : ShellTrayState)
], ShellTray.prototype, "state", void 0);
ShellTray = __decorate([
    injectable()
], ShellTray);

;

export { ShellTray };
