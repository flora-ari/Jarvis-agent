import { PreferenceShellItem } from '../base/preference/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { TRAFFIC_LANE_PATTERN } from '../../consts';
import { base_RuntimeEnvironment } from '../../../../../../../../platform-interface/contract/base';
import { EnvironmentPreference } from '../environment/index';
import { PreferencesRuntimeProvider } from '../runtime/index';
import { PreferencesState } from '../state/index';
import { isEmpty as lodash_es_isEmpty } from 'lodash-es';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class TrafficLanePreference extends PreferenceShellItem {
    get writable() {
        const configuration = this.runtime.current;
        return configuration.backendLane === undefined;
    }
    setValue(params) {
        const { applyOnRestart = false, value } = params;
        return this.persistValue(value, applyOnRestart);
    }
    setPreferenceValue(value) {
        // The generic preference contract retains null as "restore default".
        return this.persistValue(value === null ? undefined : value, false);
    }
    async loadValue() {
        await this.environment.initialize();
        await this.state.initialize();
        return this.resolveTrafficLane(this.environment.value, this.state.persisted);
    }
    async persistValue(value, applyOnRestart) {
        await this.prepareValueUpdate();
        if (value !== undefined && value !== null && typeof value !== 'string') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The traffic lane preference is invalid.');
        }
        const lane = value === null ? null : value?.trim() || undefined;
        if (lane && !TRAFFIC_LANE_PATTERN.test(lane)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The traffic lane preference is invalid.');
        }
        const environment = this.environment.value;
        await this.state.mutate((current)=>{
            if (current.trafficLanes?.[environment] === lane) {
                return current;
            }
            const trafficLanes = {
                ...current.trafficLanes
            };
            if (lane === undefined) {
                delete trafficLanes[environment];
            } else {
                trafficLanes[environment] = lane;
            }
            const { trafficLanes: _previous, ...rest } = current;
            if (!lodash_es_isEmpty(trafficLanes)) {
                return {
                    ...rest,
                    trafficLanes
                };
            }
            return rest;
        });
        if (applyOnRestart) {
            return;
        }
        this.updateCurrentValue(this.resolveTrafficLane(environment, this.state.persisted));
    }
    resolveTrafficLane(environment, persisted) {
        const configuration = this.runtime.current;
        const configured = configuration.backendLane !== undefined ? configuration.backendLane : persisted.trafficLanes?.[environment];
        if (configured !== undefined) {
            return configured;
        }
        if (environment === configuration.buildEnvironment && configuration.defaultTrafficLane !== undefined) {
            return configuration.defaultTrafficLane;
        }
        if (environment === base_RuntimeEnvironment.Staging) {
            return 'staging';
        }
        return null;
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .TRAFFIC_LANE_PREFERENCE_ID */"lane"), this.debugOnly = true;
    }
}
__decorate([
    inject(EnvironmentPreference),
    __metadata("design:type", typeof EnvironmentPreference === "undefined" ? Object : EnvironmentPreference)
], TrafficLanePreference.prototype, "environment", void 0);
__decorate([
    inject(PreferencesRuntimeProvider),
    __metadata("design:type", typeof PreferencesRuntimeProvider === "undefined" ? Object : PreferencesRuntimeProvider)
], TrafficLanePreference.prototype, "runtime", void 0);
__decorate([
    inject(PreferencesState),
    __metadata("design:type", typeof PreferencesState === "undefined" ? Object : PreferencesState)
], TrafficLanePreference.prototype, "state", void 0);
TrafficLanePreference = __decorate([
    injectable()
], TrafficLanePreference);

;

export { TrafficLanePreference };
