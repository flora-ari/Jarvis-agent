import { interface_error_InterfaceError } from '../../../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../../platform-interface/contract/base';
import { SYSTEM_AUTH_PROVIDERS } from './consts';
import { ACCOUNT_SYSTEM_AUTHORIZATION_LOG_CATEGORY } from './consts';
import { SYSTEM_AUTH_CALLBACK_SCHEME } from './consts';
import { AccountConfig } from '../../../../../configuration/index';
import { CROSS_PLATFORM_INTERFACE } from '../../../../../../../../../../consts/identifiers';
import { AdapterLogger } from '../../../../../../../../../../base/logger/index';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class AccountSystemAuthorization {
    async retryInBrowser() {
        if (this.config.current.clientPlatform !== 'macos-client') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Browser retry is only available on macOS.');
        }
        const pending = this.pending;
        if (!pending || pending.switching) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'No macOS authorization is awaiting browser retry.');
        }
        const closeSession = this.cpi.macos?.closeWebAuthenticationSession;
        if (typeof closeSession !== 'function') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The macOS authentication session cannot be closed.');
        }
        pending.switching = true;
        let timer;
        try {
            await Promise.race([
                closeSession({
                    sessionId: pending.sessionId
                }),
                new Promise((_resolve, reject)=>{
                    timer = setTimeout(()=>{
                        reject(interface_error_InterfaceError(base_InterfaceErrorCode.DeadlineExceeded, 'The macOS authentication session took too long to close.'));
                    }, 5000);
                })
            ]);
            pending.resolve(null);
        } catch (error) {
            const failure = interface_error_InterfaceError(error, 'The macOS authentication session could not be closed.');
            pending.reject(failure);
            throw failure;
        } finally{
            if (timer !== undefined) {
                clearTimeout(timer);
            }
            if (this.pending === pending) {
                this.pending = undefined;
            }
        }
    }
    async open(provider, request) {
        if (this.config.current.clientPlatform !== 'macos-client') {
            return null;
        }
        if (!SYSTEM_AUTH_PROVIDERS.has(provider)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, `The ${provider} provider is not available through macOS system authentication.`);
        }
        const openSession = this.cpi.macos?.openWebAuthenticationSession;
        if (typeof openSession !== 'function') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The macOS system authentication session is unavailable.');
        }
        if (this.pending) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'A macOS authorization is already pending.');
        }
        return await new Promise((resolve, reject)=>{
            const pending = {
                sessionId: (0,external_node_crypto_.randomUUID)(),
                resolve,
                reject,
                switching: false
            };
            this.pending = pending;
            const openNative = async ()=>{
                try {
                    this.logger.info(ACCOUNT_SYSTEM_AUTHORIZATION_LOG_CATEGORY, `session starting: provider=${provider}`);
                    const result = await openSession({
                        authorizationUrl: request.authorizationUrl,
                        callbackScheme: SYSTEM_AUTH_CALLBACK_SCHEME,
                        timeoutMs: request.timeoutMs,
                        sessionId: pending.sessionId
                    });
                    if (this.pending !== pending || pending.switching) {
                        return;
                    }
                    this.logger.info(ACCOUNT_SYSTEM_AUTHORIZATION_LOG_CATEGORY, `session returned: provider=${provider}`);
                    pending.resolve(result.callbackUrl);
                } catch (error) {
                    if (this.pending !== pending || pending.switching) {
                        return;
                    }
                    pending.reject(interface_error_InterfaceError(error, 'The macOS authentication session could not be completed.'));
                } finally{
                    if (this.pending === pending && !pending.switching) {
                        this.pending = undefined;
                    }
                }
            };
            openNative();
        });
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountSystemAuthorization.prototype, "config", void 0);
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof AccountCpi === "undefined" ? Object : AccountCpi)
], AccountSystemAuthorization.prototype, "cpi", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], AccountSystemAuthorization.prototype, "logger", void 0);
AccountSystemAuthorization = __decorate([
    injectable()
], AccountSystemAuthorization);

;

export { AccountSystemAuthorization };
