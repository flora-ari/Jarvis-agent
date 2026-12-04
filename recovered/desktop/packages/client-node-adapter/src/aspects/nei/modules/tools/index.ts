import { SocketShellService } from '../../../sei/modules/socket/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { RpcLogTarget } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ToolsNativeService {
    subscribe(eventName, listener) {
        return this.socket.subscribeNativeToolEvents(eventName, listener);
    }
    async completeInvocation(result) {
        await this.socket.completeNativeToolInvocation(result);
    }
}
__decorate([
    inject(SocketShellService),
    __metadata("design:type", typeof SocketShellService === "undefined" ? Object : SocketShellService)
], ToolsNativeService.prototype, "socket", void 0);
ToolsNativeService = __decorate([
    logCalls(RpcLogTarget.Noop),
    injectable()
], ToolsNativeService);

;

export { ToolsNativeService };
