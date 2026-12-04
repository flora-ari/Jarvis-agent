import { LogsShellService } from '../../../sei/modules/logs/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { RpcLogTarget } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class LogsNativeService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    push(params) {
        return this.shell.pushFrom('native', params);
    }
    pushMetrics(params) {
        return this.shell.pushMetricsFrom('native', params);
    }
    uploadLocal() {
        return this.shell.uploadLocal();
    }
}
__decorate([
    inject(LogsShellService),
    __metadata("design:type", typeof LogsShellService === "undefined" ? Object : LogsShellService)
], LogsNativeService.prototype, "shell", void 0);
LogsNativeService = __decorate([
    logCalls(RpcLogTarget.Noop),
    injectable()
], LogsNativeService);

;

export { LogsNativeService };
