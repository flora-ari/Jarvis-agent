import { ShellRecordDebugIpc } from './modules/ipc/index';
import { ShellRecordDebugWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellRecordDebugPanel {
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
    inject(ShellRecordDebugIpc),
    __metadata("design:type", typeof ShellRecordDebugIpc === "undefined" ? Object : ShellRecordDebugIpc)
], ShellRecordDebugPanel.prototype, "ipc", void 0);
__decorate([
    inject(ShellRecordDebugWindow),
    __metadata("design:type", typeof ShellRecordDebugWindow === "undefined" ? Object : ShellRecordDebugWindow)
], ShellRecordDebugPanel.prototype, "window", void 0);
ShellRecordDebugPanel = __decorate([
    injectable()
], ShellRecordDebugPanel);

;

export { ShellRecordDebugPanel };
