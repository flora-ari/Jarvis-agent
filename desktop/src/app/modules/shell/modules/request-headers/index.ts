import { REQUEST_FILTER } from './consts';
import { applyAuthoritativeRequestHeaders } from './utils';
import { hasExactHttpsOrigin } from './utils';
import { hasExactSecureWebSocketOrigin } from './utils';
import { utils_hasExactOrigin } from './utils';
import { ShellAccountRequestHeaders } from './modules/account/index';
import { DesktopConfiguration } from '../../../configuration/index';
import { DesktopRequestLanguage } from '../../../request-language/index';
import { ShellWebContext } from '../web-context/index';
import { ShellApiNetworkDiagnostics } from './modules/network-diagnostics/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class ShellRequestHeaders {
    configure(browserSession) {
        if (this.disposed || this.configuredSessions.has(browserSession)) {
            return;
        }
        if (!this.installed) {
            this.installed = true;
            this.configuration.application.once('will-quit', this.handleQuit);
            this.networkDiagnostics.install();
        }
        this.configuredSessions.add(browserSession);
        // Security also configures short-lived popup partitions. Cleanup registration
        // must not keep those Session objects alive until the application quits.
        for (const reference of this.sessionReferences){
            if (!reference.deref()) {
                this.sessionReferences.delete(reference);
            }
        }
        this.sessionReferences.add(new WeakRef(browserSession));
        browserSession.webRequest.onBeforeSendHeaders(REQUEST_FILTER, (details, callback)=>{
            this.prepare(browserSession, details, callback);
        });
        browserSession.webRequest.onHeadersReceived(REQUEST_FILTER, (details, callback)=>{
            this.receive(browserSession, details, callback);
        });
        browserSession.webRequest.onSendHeaders(REQUEST_FILTER, (details)=>{
            this.networkDiagnostics.sent(browserSession, details);
        });
        browserSession.webRequest.onCompleted(REQUEST_FILTER, (details)=>{
            this.networkDiagnostics.complete(browserSession, details.id);
            this.account.complete(browserSession, details.id);
        });
        browserSession.webRequest.onErrorOccurred(REQUEST_FILTER, (details)=>{
            this.networkDiagnostics.failed(browserSession, details);
            this.account.complete(browserSession, details.id);
        });
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        this.configuration.application.removeListener('will-quit', this.handleQuit);
        this.networkDiagnostics.dispose();
        for (const reference of this.sessionReferences){
            const browserSession = reference.deref();
            if (!browserSession) {
                continue;
            }
            this.account.clear(browserSession);
            // This class is the sole webRequest listener owner for these sessions.
            browserSession.webRequest.onBeforeSendHeaders(REQUEST_FILTER, null);
            browserSession.webRequest.onHeadersReceived(REQUEST_FILTER, null);
            browserSession.webRequest.onSendHeaders(REQUEST_FILTER, null);
            browserSession.webRequest.onCompleted(REQUEST_FILTER, null);
            browserSession.webRequest.onErrorOccurred(REQUEST_FILTER, null);
        }
        this.sessionReferences.clear();
    }
    async receive(browserSession, details, callback) {
        this.networkDiagnostics.received(browserSession, details.id, details.statusCode);
        if (details.statusCode !== 401) {
            callback({});
            return;
        }
        let timer;
        try {
            await Promise.race([
                this.account.recover(browserSession, details),
                new Promise((resolve)=>{
                    timer = setTimeout(resolve, (/* inlined export .AUTH_RECOVERY_TIMEOUT_MS */20000));
                })
            ]);
        } catch  {
        // Preserve the API response even when refresh fails. Only the account owner
        // decides whether a refresh failure invalidates the underlying session.
        } finally{
            clearTimeout(timer);
            // The renderer owns bounded replay; Main never rewrites 401 into success.
            callback({});
        }
    }
    async prepare(browserSession, details, callback) {
        this.networkDiagnostics.begin(browserSession, details);
        try {
            const requestHeaders = applyAuthoritativeRequestHeaders(details.requestHeaders, await this.resolve(details.url));
            await this.account.prepare(browserSession, details, requestHeaders);
            callback({
                requestHeaders
            });
        } catch (error) {
            // A failed account refresh must not retry the request using ambient cookies.
            this.networkDiagnostics.preparationCancelled(browserSession, details.id, error);
            callback({
                cancel: true
            });
        }
    }
    async resolve(requestUrl) {
        const { apiOrigin, authOrigin, canonicalWebOrigin, clientPlatform, trafficLane, webOrigin, localMode } = this.context.current;
        const isApiRequest = hasExactHttpsOrigin(requestUrl, apiOrigin, localMode) || hasExactSecureWebSocketOrigin(requestUrl, apiOrigin, localMode);
        const isAuthRequest = Boolean(authOrigin && hasExactHttpsOrigin(requestUrl, authOrigin, localMode));
        const isCanonicalWebRequest = hasExactHttpsOrigin(requestUrl, canonicalWebOrigin, localMode);
        let clientHeaders = {};
        if (isApiRequest || utils_hasExactOrigin(requestUrl, webOrigin)) {
            clientHeaders = {
                'X-App-Version': this.configuration.application.getVersion(),
                'X-Client-Platform': clientPlatform,
                ...trafficLane ? {
                    'X-Traffic-Lane': trafficLane
                } : {}
            };
        } else if ((isAuthRequest || isCanonicalWebRequest) && trafficLane) {
            clientHeaders = {
                'X-Traffic-Lane': trafficLane
            };
        }
        if (isApiRequest || utils_hasExactOrigin(requestUrl, webOrigin) || isCanonicalWebRequest) {
            clientHeaders = {
                ...clientHeaders,
                'Accept-Language': await this.requestLanguage.get()
            };
        }
        return clientHeaders;
    }
    constructor(){
        this.configuredSessions = new WeakSet();
        this.sessionReferences = new Set();
        this.installed = false;
        this.disposed = false;
        this.handleQuit = ()=>{
            this.dispose();
        };
    }
}
__decorate([
    inject(ShellAccountRequestHeaders),
    __metadata("design:type", typeof ShellAccountRequestHeaders === "undefined" ? Object : ShellAccountRequestHeaders)
], ShellRequestHeaders.prototype, "account", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellRequestHeaders.prototype, "configuration", void 0);
__decorate([
    inject(DesktopRequestLanguage),
    __metadata("design:type", typeof DesktopRequestLanguage === "undefined" ? Object : DesktopRequestLanguage)
], ShellRequestHeaders.prototype, "requestLanguage", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellRequestHeaders.prototype, "context", void 0);
__decorate([
    inject(ShellApiNetworkDiagnostics),
    __metadata("design:type", typeof ShellApiNetworkDiagnostics === "undefined" ? Object : ShellApiNetworkDiagnostics)
], ShellRequestHeaders.prototype, "networkDiagnostics", void 0);
ShellRequestHeaders = __decorate([
    injectable()
], ShellRequestHeaders);

;

export { ShellRequestHeaders };
