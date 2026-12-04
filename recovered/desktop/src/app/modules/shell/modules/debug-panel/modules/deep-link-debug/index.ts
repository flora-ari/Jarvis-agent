import { ShellDeepLinkDebugIpc } from './modules/ipc/index';
import { ShellDeepLinkDebugWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellDeepLinkDebugPanel {
    get available() {
        return true;
    }
    install() {
        if (this.installed) {
            return;
        }
        this.installed = true;
        this.ipc.install();
    }
    async show() {
        await this.window.show();
    }
    constructor(){
        this.installed = false;
    }
}
__decorate([
    inject(ShellDeepLinkDebugIpc),
    __metadata("design:type", typeof ShellDeepLinkDebugIpc === "undefined" ? Object : ShellDeepLinkDebugIpc)
], ShellDeepLinkDebugPanel.prototype, "ipc", void 0);
__decorate([
    inject(ShellDeepLinkDebugWindow),
    __metadata("design:type", typeof ShellDeepLinkDebugWindow === "undefined" ? Object : ShellDeepLinkDebugWindow)
], ShellDeepLinkDebugPanel.prototype, "window", void 0);
ShellDeepLinkDebugPanel = __decorate([
    injectable()
], ShellDeepLinkDebugPanel);

;

export { ShellDeepLinkDebugPanel };
