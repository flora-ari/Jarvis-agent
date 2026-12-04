import { ACCOUNT_OAUTH_LOG_CATEGORY } from './consts';
import { base64Url } from '../../utils';
import { defaultSha256 } from '../../utils';
import { readOAuthCallbackCode } from './utils';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { OAUTH_SCOPE } from './consts';
import { AccountConfig } from '../../../configuration/index';
import { AccountAuthClient } from '../auth-client/index';
import { AccountCandidateFlow } from '../login-candidate/index';
import { AccountIsolatedSessionProvider } from '../isolated-session/index';
import { AccountRevocation } from '../revocation/index';
import { AccountSystemAuthorization } from './modules/system-authorization/index';
import { AdapterLogger } from '../../../../../../../../base/logger/index';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';


















class AccountOAuthFlow {
    async retryInBrowser() {
        await this.systemAuthorization.retryInBrowser();
    }
    async signIn(provider) {
        this.logger.info(ACCOUNT_OAUTH_LOG_CATEGORY, `sign-in requested: provider=${provider}`);
        const state = base64Url((0,external_node_crypto_.randomBytes)(32));
        const verifier = base64Url((0,external_node_crypto_.randomBytes)(64));
        const challenge = base64Url(await defaultSha256(new TextEncoder().encode(verifier)));
        const request = this.createRequest(provider, state, challenge);
        let session;
        let stagedToken;
        let disposeSession = true;
        try {
            let callbackValue = await this.systemAuthorization.open(provider, request);
            if (callbackValue === null) {
                session = await this.sessions.create();
                const authorizationUrl = new URL(request.authorizationUrl);
                authorizationUrl.searchParams.set('browser_handoff', '1');
                callbackValue = await session.openBrowserAuthorization({
                    ...request,
                    authorizationUrl: authorizationUrl.href
                });
            }
            const code = readOAuthCallbackCode(callbackValue, request.callbackUrl, state);
            const token = await this.auth.exchangeOAuthCode(code, verifier);
            stagedToken = token;
            return await this.candidate.complete(token, (refreshed)=>{
                stagedToken = refreshed;
            });
        } catch (error) {
            const failure = interface_error_InterfaceError(error);
            if (failure.code === base_InterfaceErrorCode.Cancelled) {
                disposeSession = false;
                this.revocation.revokeOAuthCandidateInBackground(session, stagedToken);
                throw failure;
            }
            await this.revocation.revokeOAuthCandidate(stagedToken);
            throw failure;
        } finally{
            if (disposeSession && session) {
                await this.revocation.dispose(session);
            }
        }
    }
    createRequest(provider, state, challenge) {
        const config = this.config.current;
        const authorizationUrl = new URL('/api/auth/oauth2/authorize', config.authBaseUrl);
        authorizationUrl.searchParams.set('client_id', config.oauthClientId);
        authorizationUrl.searchParams.set('redirect_uri', config.oauthRedirectUri);
        authorizationUrl.searchParams.set('response_type', 'code');
        authorizationUrl.searchParams.set('scope', OAUTH_SCOPE);
        authorizationUrl.searchParams.set('state', state);
        authorizationUrl.searchParams.set('code_challenge', challenge);
        authorizationUrl.searchParams.set('code_challenge_method', 'S256');
        authorizationUrl.searchParams.set('resource', config.audience);
        authorizationUrl.searchParams.set('idp_hint', provider);
        authorizationUrl.searchParams.set('prompt', 'login');
        if (config.clientPlatform === 'windows-client' || config.clientPlatform === 'linux-client') {
            authorizationUrl.searchParams.set('browser_handoff', '1');
        }
        return {
            authorizationUrl: authorizationUrl.href,
            callbackUrl: config.oauthRedirectUri,
            timeoutMs: (/* inlined export .DEFAULT_OAUTH_TIMEOUT_MS */300000)
        };
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountOAuthFlow.prototype, "config", void 0);
__decorate([
    inject(AccountAuthClient),
    __metadata("design:type", typeof AccountAuthClient === "undefined" ? Object : AccountAuthClient)
], AccountOAuthFlow.prototype, "auth", void 0);
__decorate([
    inject(AccountCandidateFlow),
    __metadata("design:type", typeof AccountCandidateFlow === "undefined" ? Object : AccountCandidateFlow)
], AccountOAuthFlow.prototype, "candidate", void 0);
__decorate([
    inject(AccountIsolatedSessionProvider),
    __metadata("design:type", typeof AccountIsolatedSessionProvider === "undefined" ? Object : AccountIsolatedSessionProvider)
], AccountOAuthFlow.prototype, "sessions", void 0);
__decorate([
    inject(AccountRevocation),
    __metadata("design:type", typeof AccountRevocation === "undefined" ? Object : AccountRevocation)
], AccountOAuthFlow.prototype, "revocation", void 0);
__decorate([
    inject(AccountSystemAuthorization),
    __metadata("design:type", typeof AccountSystemAuthorization === "undefined" ? Object : AccountSystemAuthorization)
], AccountOAuthFlow.prototype, "systemAuthorization", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], AccountOAuthFlow.prototype, "logger", void 0);
AccountOAuthFlow = __decorate([
    injectable()
], AccountOAuthFlow);

;

export { AccountOAuthFlow };
