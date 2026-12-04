import { fetchWithSessionBearer } from '../../../../../../modules/session-bearer/fetch';
import { AccountShellService } from '../../../../../sei/modules/account/index';
import { AccountHttpClient } from '../../../../../sei/modules/account/modules/http-client/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class BrowserViewerTransport {
    async ticket(url, identity, mode, signal, assertCurrent) {
        const headers = await this.http.headers({
            contentType: 'application/json',
            includeOrigin: true,
            target: 'api'
        });
        const body = JSON.stringify({
            mode
        });
        return await this.http.request(async (_input, init)=>await fetchWithSessionBearer(this.account, identity, url, {
                ...init,
                body
            }, {
                assertCurrent
            }), url, {
            method: 'POST',
            headers,
            body,
            redirect: 'error',
            credentials: 'omit',
            signal
        });
    }
    create(address, options) {
        const NodeWebSocket = globalThis.WebSocket;
        return new NodeWebSocket(address, options);
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], BrowserViewerTransport.prototype, "account", void 0);
__decorate([
    inject(AccountHttpClient),
    __metadata("design:type", typeof AccountHttpClient === "undefined" ? Object : AccountHttpClient)
], BrowserViewerTransport.prototype, "http", void 0);
BrowserViewerTransport = __decorate([
    injectable()
], BrowserViewerTransport);

;

export { BrowserViewerTransport };
