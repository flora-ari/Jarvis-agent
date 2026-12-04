import { PreferenceShellItem } from '../base/preference/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { PreferencesState } from '../state/index';
import { PREFERENCE_SHELL_ITEM } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';
import * as __wp_7598 from 'node:crypto';
import * as __wp_4288 from 'electron';











class MeetingDetectionPreference extends PreferenceShellItem {
    get writable() {
        return true;
    }
    async loadValue() {
        await this.state.initialize();
        return this.state.persisted.meetingDetectionEnabled ?? true;
    }
    async setPreferenceValue(value) {
        await this.prepareValueUpdate();
        if (typeof value !== 'boolean') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The meeting-detection preference must be a boolean.');
        }
        const persisted = await this.state.mutate((current)=>{
            if ((current.meetingDetectionEnabled ?? true) === value) {
                return current;
            }
            const { meetingDetectionEnabled: _previous, ...rest } = current;
            if (value) {
                return rest;
            }
            return {
                ...rest,
                meetingDetectionEnabled: false
            };
        });
        if (!persisted) {
            return;
        }
        this.updateCurrentValue(persisted.meetingDetectionEnabled ?? true);
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .WellKnownPreferenceId.MeetingDetectionEnabled */"meeting-detection.enabled"), this.debugOnly = false;
    }
}
__decorate([
    inject(PreferencesState),
    __metadata("design:type", typeof PreferencesState === "undefined" ? Object : PreferencesState)
], MeetingDetectionPreference.prototype, "state", void 0);
MeetingDetectionPreference = __decorate([
    provide(PREFERENCE_SHELL_ITEM),
    injectable()
], MeetingDetectionPreference);

// EXTERNAL MODULE: external "node:crypto"
var external_node_crypto_ = __wp_7598;
// EXTERNAL MODULE: external "electron"
var external_electron_ = __wp_4288;
;

export { MeetingDetectionPreference, external_node_crypto_, external_electron_ };
