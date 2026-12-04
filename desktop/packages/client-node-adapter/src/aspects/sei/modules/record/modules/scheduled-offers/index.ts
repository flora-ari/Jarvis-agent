import { getV1ScheduledActions } from '../../../../../../../../api-client/src/generated/sdk.gen';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { recordingOfferFromScheduledAction } from '../../../../../../../../realtime-contract/src/socket/recording-offer';
import { AccountShellService } from '../../../account/index';
import { AccountSessionBarrier } from '../../../account-session-barrier/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class RecordScheduledOffers {
    async list() {
        return (await this.snapshot()).offers;
    }
    async snapshot() {
        const context = await this.account.getFreshUserSocketAuthContext();
        this.assertCurrent(context);
        const client = await this.account.createApiClient(context, ()=>this.assertCurrent(context));
        this.assertCurrent(context);
        const result = await getV1ScheduledActions({
            client,
            cache: 'no-store',
            signal: AbortSignal.timeout(10000)
        });
        const observedAtMs = performance.now();
        this.assertCurrent(context);
        if (!result.response?.ok || !result.data?.success || !Array.isArray(result.data.data?.items)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Meeting reminders could not be loaded. Please try again.');
        }
        const serverTimeMs = Date.parse(result.response.headers.get('date') ?? '');
        const offers = result.data.data.items.flatMap((action)=>{
            const offer = recordingOfferFromScheduledAction(action);
            if (!offer) {
                return [];
            }
            return [
                offer
            ];
        });
        return {
            offers,
            clock: Number.isFinite(serverTimeMs) ? {
                serverTimeMs,
                observedAtMs
            } : null
        };
    }
    assertCurrent(context) {
        if (!context || this.accountBarrier.suspended || !this.account.isCurrentUserSocketAuthContext(context)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The account session changed.');
        }
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], RecordScheduledOffers.prototype, "account", void 0);
__decorate([
    inject(AccountSessionBarrier),
    __metadata("design:type", typeof AccountSessionBarrier === "undefined" ? Object : AccountSessionBarrier)
], RecordScheduledOffers.prototype, "accountBarrier", void 0);
RecordScheduledOffers = __decorate([
    injectable()
], RecordScheduledOffers);

;

export { RecordScheduledOffers };
