import { interface_error_InterfaceError } from '../../../../../../../../../../../../base/interface-error/index';
import { resolveTokenExpiry } from '../../../../../../utils';
import { assertRefreshCredential } from '../../../../../../utils';
import { utils_isJsonObject } from '../../../../../../utils';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../../../../platform-interface/contract/base';
import { assertAccessToken } from '../../../../../../utils';
import { AccountConfig } from '../../../../../../../configuration/index';
import { AccountHttpClient } from '../../../../../../../http-client/index';
import * as external_node_perf_hooks_ from 'node:perf_hooks';
import { isNumber as lodash_es_isNumber, isFinite as lodash_es_isFinite } from 'lodash-es';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class AccountSessionTokenClient {
    async issue(fetcher, sessionToken, terminal) {
        const config = this.config.current;
        const startedAt = external_node_perf_hooks_.performance.now();
        const response = await this.http.request(fetcher, new URL('/api/auth/token', config.authBaseUrl), {
            method: 'GET',
            headers: await this.http.headers({
                bearerToken: sessionToken,
                includeOrigin: true
            }),
            cache: 'no-store',
            redirect: 'error'
        });
        if (!response.ok) {
            throw interface_error_InterfaceError(await this.http.responseError(response, {
                terminalOnInvalidCredential: terminal
            }));
        }
        const jwt = this.read(await this.http.readJson(response));
        return {
            accessToken: jwt.accessToken,
            ...resolveTokenExpiry(jwt.accessToken, jwt.expiresInSeconds, response, startedAt)
        };
    }
    async refresh(token, terminal) {
        const credential = assertRefreshCredential(token.refreshCredential, 'better-auth-session', terminal);
        const jwt = await this.issue(globalThis.fetch, credential, terminal);
        return {
            source: 'better-auth-session',
            ...jwt,
            refreshCredential: token.refreshCredential
        };
    }
    async establish(fetcher, credential) {
        const sessionToken = assertRefreshCredential(credential, 'better-auth-session');
        const jwt = await this.issue(fetcher, sessionToken, false);
        return {
            source: 'better-auth-session',
            ...jwt,
            refreshCredential: sessionToken
        };
    }
    read(payload) {
        if (!utils_isJsonObject(payload)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned invalid credentials.');
        }
        const accessToken = assertAccessToken(payload['token']);
        const declaredExpiry = payload['expiresIn'] ?? payload['expires_in'];
        let expiresInSeconds = (/* inlined export .BETTER_AUTH_JWT_FALLBACK_TTL_SECONDS */540);
        if (lodash_es_isNumber(declaredExpiry) && lodash_es_isFinite(declaredExpiry) && declaredExpiry > 0) {
            expiresInSeconds = declaredExpiry;
        }
        return {
            accessToken,
            expiresInSeconds
        };
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountSessionTokenClient.prototype, "config", void 0);
__decorate([
    inject(AccountHttpClient),
    __metadata("design:type", typeof AccountHttpClient === "undefined" ? Object : AccountHttpClient)
], AccountSessionTokenClient.prototype, "http", void 0);
AccountSessionTokenClient = __decorate([
    injectable()
], AccountSessionTokenClient);

;

export { AccountSessionTokenClient };
