import { SocketShellService } from '../../../sei/modules/socket/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class SocketWebService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    getSocketState() {
        return this.shell.getSocketState();
    }
    forceSync() {
        return this.shell.forceSync();
    }
}
__decorate([
    inject(SocketShellService),
    __metadata("design:type", typeof SocketShellService === "undefined" ? Object : SocketShellService)
], SocketWebService.prototype, "shell", void 0);
SocketWebService = __decorate([
    logCalls(),
    injectable()
], SocketWebService);

;

export { SocketWebService };
