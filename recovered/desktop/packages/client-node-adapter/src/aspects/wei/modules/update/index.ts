import { UpdateShellService } from '../../../sei/modules/update/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class UpdateWebService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    getVersionInfo() {
        return this.shell.getVersionInfo();
    }
    getUpdateState() {
        return this.shell.getUpdateState();
    }
    performUpdateAction(params) {
        const { action } = params;
        return this.shell.performUpdateAction({
            action
        });
    }
}
__decorate([
    inject(UpdateShellService),
    __metadata("design:type", typeof UpdateShellService === "undefined" ? Object : UpdateShellService)
], UpdateWebService.prototype, "shell", void 0);
UpdateWebService = __decorate([
    logCalls(),
    injectable()
], UpdateWebService);

;

export { UpdateWebService };
