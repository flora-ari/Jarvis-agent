import { ShellToolPermissionsIpc } from './modules/ipc/index';
import { ShellToolPermissionsWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellToolPermissionsPanel {
    install() {
        this.ipc.install();
    }
    show() {
        return this.window.show();
    }
}
__decorate([
    inject(ShellToolPermissionsIpc),
    __metadata("design:type", typeof ShellToolPermissionsIpc === "undefined" ? Object : ShellToolPermissionsIpc)
], ShellToolPermissionsPanel.prototype, "ipc", void 0);
__decorate([
    inject(ShellToolPermissionsWindow),
    __metadata("design:type", typeof ShellToolPermissionsWindow === "undefined" ? Object : ShellToolPermissionsWindow)
], ShellToolPermissionsPanel.prototype, "window", void 0);
ShellToolPermissionsPanel = __decorate([
    injectable()
], ShellToolPermissionsPanel);

;

export { ShellToolPermissionsPanel };
