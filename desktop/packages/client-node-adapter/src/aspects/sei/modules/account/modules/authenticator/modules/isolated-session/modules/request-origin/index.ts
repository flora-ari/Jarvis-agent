import { AccountConfig } from '../../../../../configuration/index';
import { PreferencesShellService } from '../../../../../../../preferences/index';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';







class AccountIsolatedSessionRequestOrigin {
    configure(session) {
        const config = this.config.current;
        const authOrigin = new URL(config.authBaseUrl).origin;
        session.webRequest.onBeforeSendHeaders({
            urls: [
                `${authOrigin}/*`
            ]
        }, (details, callback)=>{
            const trafficLane = this.readTrafficLane();
            const needsTrustedOrigin = details.resourceType === 'other';
            if (!needsTrustedOrigin && !trafficLane) {
                callback({});
                return;
            }
            const requestHeaders = this.withHeaders(details.requestHeaders, needsTrustedOrigin ? config.webOrigin : undefined, trafficLane);
            callback({
                requestHeaders
            });
        });
    }
    readTrafficLane() {
        try {
            return this.preferences?.trafficLane.value ?? null;
        } catch  {
            return null;
        }
    }
    withHeaders(headers, trustedOrigin, trafficLane) {
        const requestHeaders = {};
        for (const [name, value] of Object.entries(headers)){
            const lower = name.toLowerCase();
            if (trustedOrigin && lower === 'origin' || lower === 'x-traffic-lane') {
                continue;
            }
            requestHeaders[name] = value;
        }
        if (trustedOrigin) {
            requestHeaders['Origin'] = trustedOrigin;
        }
        if (trafficLane) {
            requestHeaders['X-Traffic-Lane'] = trafficLane;
        }
        return requestHeaders;
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountIsolatedSessionRequestOrigin.prototype, "config", void 0);
__decorate([
    inject(PreferencesShellService),
    optional_optional(),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], AccountIsolatedSessionRequestOrigin.prototype, "preferences", void 0);
AccountIsolatedSessionRequestOrigin = __decorate([
    injectable()
], AccountIsolatedSessionRequestOrigin);

;

export { AccountIsolatedSessionRequestOrigin };
