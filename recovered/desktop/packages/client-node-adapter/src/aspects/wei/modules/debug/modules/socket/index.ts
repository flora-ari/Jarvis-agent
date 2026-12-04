import { DebugSocketShellService } from '../../../../../sei/modules/debug/modules/socket/index';
import { logCalls } from '../../../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class DebugSocketWebService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    getState() {
        return this.shell.getState();
    }
    setPreferredTransport(params) {
        const { transport } = params;
        return this.shell.setPreferredTransport({
            transport
        });
    }
    setOffline(params) {
        const { enabled } = params;
        return this.shell.setOffline({
            enabled
        });
    }
    setPacketLoss(params) {
        const { enabled } = params;
        return this.shell.setPacketLoss({
            enabled
        });
    }
    disconnectWorker() {
        return this.shell.disconnectWorker();
    }
}
__decorate([
    inject(DebugSocketShellService),
    __metadata("design:type", typeof DebugSocketShellService === "undefined" ? Object : DebugSocketShellService)
], DebugSocketWebService.prototype, "shell", void 0);
DebugSocketWebService = __decorate([
    logCalls(),
    injectable()
], DebugSocketWebService);

;

export { DebugSocketWebService };
