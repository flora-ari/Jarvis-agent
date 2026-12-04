import { PreferencesShellService } from '../../../sei/modules/preferences/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class PreferencesNativeService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    listPreferences() {
        return this.shell.listPreferences();
    }
    setPreferenceValue(params) {
        const { preferenceId, value } = params;
        return this.shell.setPreferenceValue({
            preferenceId,
            value
        });
    }
}
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], PreferencesNativeService.prototype, "shell", void 0);
PreferencesNativeService = __decorate([
    logCalls(),
    injectable()
], PreferencesNativeService);

;

export { PreferencesNativeService };
