import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';
import * as __wp_1455 from 'node:fs/promises';
import * as __wp_6760 from 'node:path';






class PreferencesRuntimeProvider {
    get current() {
        if (!this.value) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The preferences runtime is not available.');
        }
        return this.value;
    }
    configure(configuration) {
        if (this.value) {
            return;
        }
        this.value = {
            ...configuration
        };
    }
}
PreferencesRuntimeProvider = __decorate([
    injectable()
], PreferencesRuntimeProvider);

// EXTERNAL MODULE: external "node:fs/promises"
var promises_ = __wp_1455;
// EXTERNAL MODULE: external "node:path"
var external_node_path_ = __wp_6760;
;

export { PreferencesRuntimeProvider, promises_, external_node_path_ };
