import { RPC_DEBUG_CLOSE_CHANNEL } from '../../../../../../../../../modules/rpc-debug-api';
import { RPC_DEBUG_SUBSCRIBE_CHANNEL } from '../../../../../../../../../modules/rpc-debug-api';
import { RPC_DEBUG_UNSUBSCRIBE_CHANNEL } from '../../../../../../../../../modules/rpc-debug-api';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import { ShellRpcDebugWindow } from '../window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellRpcDebugIpc {
    install() {
        const ipc = this.configuration.ipc;
        ipc.removeHandler(RPC_DEBUG_CLOSE_CHANNEL);
        ipc.removeHandler(RPC_DEBUG_SUBSCRIBE_CHANNEL);
        ipc.removeHandler(RPC_DEBUG_UNSUBSCRIBE_CHANNEL);
        ipc.handle(RPC_DEBUG_CLOSE_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.close();
        });
        ipc.handle(RPC_DEBUG_SUBSCRIBE_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.setRendererSubscribed(true);
        });
        ipc.handle(RPC_DEBUG_UNSUBSCRIBE_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.setRendererSubscribed(false);
        });
    }
    assertTrustedSender(event) {
        if (this.window.isTrustedSender(event)) {
            return;
        }
        throw new Error('Rejected untrusted RPC debug IPC sender');
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellRpcDebugIpc.prototype, "configuration", void 0);
__decorate([
    inject(ShellRpcDebugWindow),
    __metadata("design:type", typeof ShellRpcDebugWindow === "undefined" ? Object : ShellRpcDebugWindow)
], ShellRpcDebugIpc.prototype, "window", void 0);
ShellRpcDebugIpc = __decorate([
    injectable()
], ShellRpcDebugIpc);

;

export { ShellRpcDebugIpc };
