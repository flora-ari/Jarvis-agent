import { ADJUST_REGISTRATION_ENDPOINT } from '../../consts';
import { isDesktopAdjustAcceptedResponse } from '../../../../utils';
import { parseDesktopAdjustRetryAfter } from '../../../../utils';
import { ClientNodeAdapter } from '../../../../../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { DesktopRequestLanguage } from '../../../../../request-language/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class DesktopAdjustRegistrationTransport {
    async send(context, identity) {
        const { account } = this.nodeAdapter.sei;
        const runtime = account.runtimeSnapshot;
        if (runtime.environment !== context.environment || identity.environment !== context.environment) {
            return {
                kind: 'retry'
            };
        }
        const trafficLane = this.nodeAdapter.sei.preferences.trafficLane.value;
        const abortController = new AbortController();
        const timeout = setTimeout(()=>{
            abortController.abort();
        }, (/* inlined export .ADJUST_REQUEST_TIMEOUT_MS */10000));
        this.abortController = abortController;
        let response;
        let responseText;
        try {
            const authenticatedFetch = account.createAuthenticatedFetch(identity);
            response = await authenticatedFetch(new URL(ADJUST_REGISTRATION_ENDPOINT, runtime.apiBaseUrl), {
                body: JSON.stringify({
                    externalDeviceId: context.externalDeviceId
                }),
                headers: {
                    'Accept-Language': await this.requestLanguage.get(),
                    'Content-Type': 'application/json',
                    'X-App-Version': this.configuration.application.getVersion(),
                    'X-Client-Platform': context.platform,
                    ...trafficLane ? {
                        'X-Traffic-Lane': trafficLane
                    } : {}
                },
                method: 'PUT',
                redirect: 'error',
                signal: abortController.signal
            });
            responseText = await response.text();
        } catch  {
            return {
                kind: 'retry'
            };
        } finally{
            clearTimeout(timeout);
            if (this.abortController === abortController) {
                this.abortController = undefined;
            }
        }
        if (response.ok && isDesktopAdjustAcceptedResponse(responseText)) {
            return {
                kind: 'completed'
            };
        }
        if (response.ok) {
            return {
                kind: 'retry'
            };
        }
        if (response.status === 401 || response.status === 429 || response.status >= 500) {
            return {
                kind: 'retry',
                retryAfterMs: parseDesktopAdjustRetryAfter(response.headers.get('Retry-After'), Date.now())
            };
        }
        return {
            kind: 'completed'
        };
    }
    stop() {
        this.abortController?.abort();
        this.abortController = undefined;
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopAdjustRegistrationTransport.prototype, "nodeAdapter", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopAdjustRegistrationTransport.prototype, "configuration", void 0);
__decorate([
    inject(DesktopRequestLanguage),
    __metadata("design:type", typeof DesktopRequestLanguage === "undefined" ? Object : DesktopRequestLanguage)
], DesktopAdjustRegistrationTransport.prototype, "requestLanguage", void 0);
DesktopAdjustRegistrationTransport = __decorate([
    injectable()
], DesktopAdjustRegistrationTransport);

;

export { DesktopAdjustRegistrationTransport };
