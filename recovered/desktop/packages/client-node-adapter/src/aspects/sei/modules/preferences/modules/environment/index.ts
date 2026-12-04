import { PreferenceShellItem } from '../base/preference/index';
import { base_RuntimeEnvironment } from '../../../../../../../../platform-interface/contract/base';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { PreferencesRuntimeProvider } from '../runtime/index';
import { PreferencesState } from '../state/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class EnvironmentPreference extends PreferenceShellItem {
    get writable() {
        const configuration = this.runtime.current;
        return configuration.buildEnvironment !== base_RuntimeEnvironment.Production && configuration.environmentOverride === undefined && configuration.backendLane === undefined;
    }
    setValue(params) {
        const { value } = params;
        return this.setPreferenceValue(value);
    }
    async setPreferenceValue(value) {
        await this.prepareValueUpdate();
        if (value !== base_RuntimeEnvironment.Development && value !== base_RuntimeEnvironment.Staging && value !== base_RuntimeEnvironment.Production) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The runtime environment preference is invalid.');
        }
        const persisted = await this.state.mutate((current)=>{
            if (value === current.environment) {
                return current;
            }
            return {
                ...current,
                environment: value
            };
        });
        if (!persisted) {
            return;
        }
        this.scheduleRestart();
    }
    async loadValue() {
        await this.state.initialize();
        const configuration = this.runtime.current;
        if (configuration.buildEnvironment !== base_RuntimeEnvironment.Production) {
            return configuration.environmentOverride ?? this.state.persisted.environment;
        }
        return configuration.buildEnvironment;
    }
    scheduleRestart() {
        if (this.restartScheduled) {
            return;
        }
        this.restartScheduled = true;
        setImmediate(()=>{
            const { application } = this.runtime.current;
            application.relaunch();
            application.quit();
        });
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .ENVIRONMENT_PREFERENCE_ID */"env"), this.debugOnly = true, this.restartScheduled = false;
    }
}
__decorate([
    inject(PreferencesRuntimeProvider),
    __metadata("design:type", typeof PreferencesRuntimeProvider === "undefined" ? Object : PreferencesRuntimeProvider)
], EnvironmentPreference.prototype, "runtime", void 0);
__decorate([
    inject(PreferencesState),
    __metadata("design:type", typeof PreferencesState === "undefined" ? Object : PreferencesState)
], EnvironmentPreference.prototype, "state", void 0);
EnvironmentPreference = __decorate([
    injectable()
], EnvironmentPreference);

;

export { EnvironmentPreference };
