import { isAccountOAuthProviderId } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { normalizeEmail } from './utils';
import { normalizeEmailCode } from './utils';
import { normalizePhoneNumber } from './utils';
import { base_RuntimeEnvironment } from '../../../../../../../../platform-interface/contract/base';
import { AccountConfig } from '../configuration/index';
import { AccountAuthClient } from './modules/auth-client/index';
import { AccountCandidateFlow } from './modules/login-candidate/index';
import { AccountOAuthFlow } from './modules/oauth-flow/index';
import { AccountRevocation } from './modules/revocation/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class DefaultAccountAuthenticator {
    normalizeProvider(providerId) {
        const provider = providerId.trim();
        if (!isAccountOAuthProviderId(provider)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The OAuth provider is not supported.');
        }
        return provider;
    }
    async verifyLocalCredentials(params) {
        if (!this.config.current.localAuthEnabled) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Local account login is not enabled.');
        }
        return await this.candidate.verifyLocalCredentials(params);
    }
    constructor(){
        this.signInWithOAuth = async (providerId)=>{
            try {
                const provider = this.normalizeProvider(providerId);
                return await this.oauth.signIn(provider);
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The OAuth account sign-in could not be completed.');
            }
        };
        this.retryOAuthInBrowser = async ()=>{
            await this.oauth.retryInBrowser();
        };
        this.requestEmailCode = async (email)=>{
            try {
                await this.auth.requestEmailCode(normalizeEmail(email));
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The email verification code could not be requested.');
            }
        };
        this.verifyEmailCode = async (email, code)=>{
            try {
                const normalizedEmail = normalizeEmail(email);
                const normalizedCode = normalizeEmailCode(code);
                return await this.candidate.verifyEmailCode(normalizedEmail, normalizedCode);
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The email account sign-in could not be completed.');
            }
        };
        this.requestPhoneCode = async (phoneNumber)=>{
            try {
                await this.auth.requestPhoneCode(normalizePhoneNumber(phoneNumber, this.config.current.environment === base_RuntimeEnvironment.Development));
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The phone verification code could not be requested.');
            }
        };
        this.verifyPhoneCode = async (phoneNumber, code)=>{
            try {
                const normalizedPhoneNumber = normalizePhoneNumber(phoneNumber, this.config.current.environment === base_RuntimeEnvironment.Development);
                const normalizedCode = normalizeEmailCode(code);
                return await this.candidate.verifyPhoneCode(normalizedPhoneNumber, normalizedCode);
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The phone account sign-in could not be completed.');
            }
        };
        this.refresh = async (record)=>{
            try {
                return await this.auth.refreshRecord(record);
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The account session could not be refreshed.');
            }
        };
        this.revoke = async (record)=>{
            try {
                await this.revocation.revoke(record);
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The account session could not be revoked.');
            }
        };
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], DefaultAccountAuthenticator.prototype, "config", void 0);
__decorate([
    inject(AccountAuthClient),
    __metadata("design:type", typeof AccountAuthClient === "undefined" ? Object : AccountAuthClient)
], DefaultAccountAuthenticator.prototype, "auth", void 0);
__decorate([
    inject(AccountCandidateFlow),
    __metadata("design:type", typeof AccountCandidateFlow === "undefined" ? Object : AccountCandidateFlow)
], DefaultAccountAuthenticator.prototype, "candidate", void 0);
__decorate([
    inject(AccountOAuthFlow),
    __metadata("design:type", typeof AccountOAuthFlow === "undefined" ? Object : AccountOAuthFlow)
], DefaultAccountAuthenticator.prototype, "oauth", void 0);
__decorate([
    inject(AccountRevocation),
    __metadata("design:type", typeof AccountRevocation === "undefined" ? Object : AccountRevocation)
], DefaultAccountAuthenticator.prototype, "revocation", void 0);
DefaultAccountAuthenticator = __decorate([
    injectable()
], DefaultAccountAuthenticator);

;

export { DefaultAccountAuthenticator };
