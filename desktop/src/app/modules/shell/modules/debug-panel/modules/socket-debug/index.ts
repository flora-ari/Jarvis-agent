import { ClientNodeAdapter } from '../../../../../../../../packages/client-node-adapter/src/adapter/index';
import { ShellSocketDebugIpc } from './modules/ipc/index';
import { ShellSocketDebugWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellSocketDebugPanel {
    get available() {
        return true;
    }
    async install() {
        this.ipc.install();
        if (this.subscription) {
            return;
        }
        this.subscription = await this.adapter.sei.debug.userSocket.subscribe('recorded', (record)=>{
            this.window.publish(record);
        });
    }
    async show() {
        await this.window.show();
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], ShellSocketDebugPanel.prototype, "adapter", void 0);
__decorate([
    inject(ShellSocketDebugIpc),
    __metadata("design:type", typeof ShellSocketDebugIpc === "undefined" ? Object : ShellSocketDebugIpc)
], ShellSocketDebugPanel.prototype, "ipc", void 0);
__decorate([
    inject(ShellSocketDebugWindow),
    __metadata("design:type", typeof ShellSocketDebugWindow === "undefined" ? Object : ShellSocketDebugWindow)
], ShellSocketDebugPanel.prototype, "window", void 0);
ShellSocketDebugPanel = __decorate([
    injectable()
], ShellSocketDebugPanel);

;

export { ShellSocketDebugPanel };
