import { AccountHeaders } from './modules/headers/index';
import { AccountRequest } from './modules/request/index';
import { AccountResponseReader } from './modules/response-reader/index';
import { AccountErrorMapper } from './modules/error-mapper/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class AccountHttpClient {
    async headers({ bearerToken, contentType, includeOrigin, target } = {}) {
        return await this.header.build({
            bearerToken,
            contentType,
            includeOrigin,
            target
        });
    }
    async request(fetcher, input, init) {
        return await this.transport.send(fetcher, input, init);
    }
    async readJson(response) {
        try {
            return await this.reader.readJson(response);
        } finally{
            this.transport.release(response);
        }
    }
    async responseError(response, { invalidArgumentOnBadRequest, recognizeRegistrationRestriction, terminalOnInvalidCredential } = {}) {
        return await this.errors.map(response, {
            invalidArgumentOnBadRequest,
            recognizeRegistrationRestriction,
            terminalOnInvalidCredential
        });
    }
}
__decorate([
    inject(AccountHeaders),
    __metadata("design:type", typeof AccountHeaders === "undefined" ? Object : AccountHeaders)
], AccountHttpClient.prototype, "header", void 0);
__decorate([
    inject(AccountRequest),
    __metadata("design:type", typeof AccountRequest === "undefined" ? Object : AccountRequest)
], AccountHttpClient.prototype, "transport", void 0);
__decorate([
    inject(AccountResponseReader),
    __metadata("design:type", typeof AccountResponseReader === "undefined" ? Object : AccountResponseReader)
], AccountHttpClient.prototype, "reader", void 0);
__decorate([
    inject(AccountErrorMapper),
    __metadata("design:type", typeof AccountErrorMapper === "undefined" ? Object : AccountErrorMapper)
], AccountHttpClient.prototype, "errors", void 0);
AccountHttpClient = __decorate([
    injectable()
], AccountHttpClient);

;

export { AccountHttpClient };
