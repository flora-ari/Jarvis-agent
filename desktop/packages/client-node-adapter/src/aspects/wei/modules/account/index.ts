import { AccountShellService } from '../../../sei/modules/account/index';
import { logCalls, logCall, RpcLogTarget } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class AccountWebService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    signInWithOAuth(params) {
        const { providerId } = params;
        return this.shell.signInWithOAuth({
            providerId
        });
    }
    retryOAuthInBrowser() {
        return this.shell.retryOAuthInBrowser();
    }
    requestEmailCode(params) {
        const { email } = params;
        return this.shell.requestEmailCode({
            email
        });
    }
    verifyEmailCode(params) {
        const { code, email } = params;
        return this.shell.verifyEmailCode({
            code,
            email
        });
    }
    requestPhoneCode(params) {
        const { phoneNumber } = params;
        return this.shell.requestPhoneCode({
            phoneNumber
        });
    }
    verifyLocalCredentials(params) {
        return this.shell.verifyLocalCredentials(params);
    }
    verifyPhoneCode(params) {
        const { code, phoneNumber } = params;
        return this.shell.verifyPhoneCode({
            code,
            phoneNumber
        });
    }
    getAccountSnapshot() {
        return this.shell.getAccountSnapshot();
    }
    getFreshAccountSnapshot() {
        return this.shell.getFreshAccountSnapshot();
    }
    listAccounts() {
        return this.shell.listAccounts();
    }
    switchAccount(params) {
        const { accountId } = params;
        return this.shell.switchAccount({
            accountId
        });
    }
    signOut() {
        return this.shell.signOut();
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], AccountWebService.prototype, "shell", void 0);
// This method's entire call, including failures, is excluded from RPC reporting.
__decorate([
    logCall(RpcLogTarget.Noop)
], AccountWebService.prototype, 'verifyLocalCredentials', null);
AccountWebService = __decorate([
    logCalls((/* inlined export .PushTarget.Sentry */"sentry")),
    injectable()
], AccountWebService);

;

export { AccountWebService };
