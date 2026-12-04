import { configureAccountIsolatedSessionSecurity } from './utils';
import { ElectronAccountIsolatedSession } from './modules/session/index';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { AccountBrowserAuthorization } from './modules/browser-authorization/index';
import { AccountIsolatedSessionRequestOrigin } from './modules/request-origin/index';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class AccountIsolatedSessionProvider {
    async create() {
        try {
            const isolatedSession = external_electron_.session.fromPartition(`account-auth:${(0,external_node_crypto_.randomUUID)()}`, {
                cache: false
            });
            configureAccountIsolatedSessionSecurity(isolatedSession);
            this.requestOrigin.configure(isolatedSession);
            return new ElectronAccountIsolatedSession(isolatedSession, this.browserAuthorization);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'The isolated account session could not be created.');
        }
    }
}
__decorate([
    inject(AccountBrowserAuthorization),
    __metadata("design:type", typeof AccountBrowserAuthorization === "undefined" ? Object : AccountBrowserAuthorization)
], AccountIsolatedSessionProvider.prototype, "browserAuthorization", void 0);
__decorate([
    inject(AccountIsolatedSessionRequestOrigin),
    __metadata("design:type", typeof AccountIsolatedSessionRequestOrigin === "undefined" ? Object : AccountIsolatedSessionRequestOrigin)
], AccountIsolatedSessionProvider.prototype, "requestOrigin", void 0);
AccountIsolatedSessionProvider = __decorate([
    injectable()
], AccountIsolatedSessionProvider);

;

export { AccountIsolatedSessionProvider };
