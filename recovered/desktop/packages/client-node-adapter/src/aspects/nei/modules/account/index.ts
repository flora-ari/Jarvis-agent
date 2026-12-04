import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { AccountShellService } from '../../../sei/modules/account/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class AccountNativeService extends readonly_events_ReadonlyEvents {
    getFreshAuthContext() {
        return this.shell.getFreshNativeAuthContext();
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], AccountNativeService.prototype, "shell", void 0);
AccountNativeService = __decorate([
    logCalls((/* inlined export .PushTarget.Sentry */"sentry")),
    injectable()
], AccountNativeService);

;

export { AccountNativeService };
