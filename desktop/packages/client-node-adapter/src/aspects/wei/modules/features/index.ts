import { FeaturesShellService } from '../../../sei/modules/features/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class FeaturesWebService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    listFeatures() {
        return this.shell.listFeatures();
    }
    getFeature(params) {
        const { featureId } = params;
        return this.shell.getFeature({
            featureId
        });
    }
    setOverrideValue(params) {
        const { featureId, value } = params;
        return this.shell.setOverrideValue({
            featureId,
            value
        });
    }
    resetOverrides() {
        return this.shell.resetOverrides();
    }
}
__decorate([
    inject(FeaturesShellService),
    __metadata("design:type", typeof FeaturesShellService === "undefined" ? Object : FeaturesShellService)
], FeaturesWebService.prototype, "shell", void 0);
FeaturesWebService = __decorate([
    logCalls((/* inlined export .PushTarget.Sentry */"sentry")),
    injectable()
], FeaturesWebService);

;

export { FeaturesWebService };
