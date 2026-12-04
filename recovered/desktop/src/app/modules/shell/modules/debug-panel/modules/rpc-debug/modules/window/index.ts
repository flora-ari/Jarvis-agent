import { RPC_DEBUG_RECORD_CHANNEL } from '../../../../../../../../../modules/rpc-debug-api';
import { ShellCaptureDebugWindow } from '../../../capture-debug-window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellRpcDebugWindow {
    close() {
        this.window.close();
    }
    isTrustedSender(event) {
        return this.window.isTrustedSender(event);
    }
    publish(event) {
        this.window.publish(RPC_DEBUG_RECORD_CHANNEL, event);
    }
    setRendererSubscribed(subscribed) {
        this.window.setRendererSubscribed(RPC_DEBUG_RECORD_CHANNEL, subscribed);
    }
    async show() {
        await this.window.show();
    }
}
__decorate([
    inject(ShellCaptureDebugWindow),
    __metadata("design:type", typeof ShellCaptureDebugWindow === "undefined" ? Object : ShellCaptureDebugWindow)
], ShellRpcDebugWindow.prototype, "window", void 0);
ShellRpcDebugWindow = __decorate([
    injectable()
], ShellRpcDebugWindow);

;

export { ShellRpcDebugWindow };
