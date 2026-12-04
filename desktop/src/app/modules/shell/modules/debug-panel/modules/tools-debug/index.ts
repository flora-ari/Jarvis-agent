import { ClientNodeAdapter } from '../../../../../../../../packages/client-node-adapter/src/adapter/index';
import { ShellToolsDebugIpc } from './modules/ipc/index';
import { ShellToolsDebugWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellToolsDebugPanel {
    get available() {
        return true;
    }
    async install() {
        this.ipc.install();
        if (this.subscription) {
            return;
        }
        this.subscription = await this.adapter.sei.debug.tools.subscribe('recorded', (record)=>{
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
], ShellToolsDebugPanel.prototype, "adapter", void 0);
__decorate([
    inject(ShellToolsDebugIpc),
    __metadata("design:type", typeof ShellToolsDebugIpc === "undefined" ? Object : ShellToolsDebugIpc)
], ShellToolsDebugPanel.prototype, "ipc", void 0);
__decorate([
    inject(ShellToolsDebugWindow),
    __metadata("design:type", typeof ShellToolsDebugWindow === "undefined" ? Object : ShellToolsDebugWindow)
], ShellToolsDebugPanel.prototype, "window", void 0);
ShellToolsDebugPanel = __decorate([
    injectable()
], ShellToolsDebugPanel);

;

export { ShellToolsDebugPanel };
