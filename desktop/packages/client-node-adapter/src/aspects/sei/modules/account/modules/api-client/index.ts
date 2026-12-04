import { createClient } from '../../../../../../../../api-client/src/generated/client/client.gen';
import { AccountHttpClient } from '../http-client/index';
import { AccountConfig } from '../configuration/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class AccountApiClient {
    async create(authenticatedFetch) {
        const apiBaseUrl = this.config.current.apiBaseUrl;
        const apiFetch = async (input, init)=>await this.http.request(authenticatedFetch, input, {
                ...init,
                signal: init?.signal ?? (input instanceof Request ? input.signal : null)
            });
        return createClient({
            baseUrl: apiBaseUrl,
            fetch: apiFetch,
            redirect: 'error',
            headers: await this.http.headers({
                target: 'api'
            })
        });
    }
    /** Best-effort cleanup after sign-out must retain the departed owner's credential. */ async createDetached(accessToken) {
        const apiFetch = async (input, init)=>await this.http.request(globalThis.fetch, input, init);
        const baseUrl = this.config.current.apiBaseUrl;
        const headers = await this.http.headers({
            target: 'api'
        });
        return createClient({
            baseUrl,
            auth: accessToken,
            fetch: apiFetch,
            redirect: 'error',
            headers
        });
    }
}
__decorate([
    inject(AccountHttpClient),
    __metadata("design:type", typeof AccountHttpClient === "undefined" ? Object : AccountHttpClient)
], AccountApiClient.prototype, "http", void 0);
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountApiClient.prototype, "config", void 0);
AccountApiClient = __decorate([
    injectable()
], AccountApiClient);

;

export { AccountApiClient };
