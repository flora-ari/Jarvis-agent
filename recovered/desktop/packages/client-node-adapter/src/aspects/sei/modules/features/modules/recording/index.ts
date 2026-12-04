import { FeatureShellItem } from '../base/feature/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { FEATURE_SHELL_ITEM } from '../../consts';
import { RECORDING_SUPPORTED } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';









class RecordingFeature extends FeatureShellItem {
    setValue(_value) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'The recording capability cannot be overridden.');
    }
    getInitialEffectiveValue() {
        return true;
    }
    normalizeValue(value) {
        if (typeof value !== 'boolean') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The recording capability requires a boolean value.');
        }
        return value;
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .WellKnownFeatureId.Recording */"recording");
    }
}
RecordingFeature = __decorate([
    provide(FEATURE_SHELL_ITEM, (binding)=>{
        binding.whenAnyAncestorTagged(RECORDING_SUPPORTED, true);
    }),
    injectable()
], RecordingFeature);

;

export { RecordingFeature };
