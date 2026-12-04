import { promises_ } from '../../../preferences/modules/runtime/index';
import { LEGACY_FILE_INVENTORY_NAME } from './consts';
import { PreferencesShellService } from '../../../preferences/index';
import { AdapterLogger } from '../../../../../../base/logger/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class LegacyFileInventoryCleanup {
    start() {
        this.run();
    }
    async run() {
        try {
            const directory = (0,external_node_path_.dirname)(this.preferences.settingsPath);
            const names = await (0,promises_.readdir)(directory);
            for (const name of names){
                if (name === LEGACY_FILE_INVENTORY_NAME || /^file-inventory\.json\.\d+\.\d+\.tmp$/u.test(name)) {
                    await (0,promises_.rm)((0,external_node_path_.join)(directory, name), {
                        force: true
                    });
                }
            }
        } catch (error) {
            if (error.code === 'ENOENT') {
                return;
            }
            this.logger.warn('file-inventory', 'Legacy snapshot cleanup failed; no data will be uploaded.');
        }
    }
}
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], LegacyFileInventoryCleanup.prototype, "preferences", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], LegacyFileInventoryCleanup.prototype, "logger", void 0);
LegacyFileInventoryCleanup = __decorate([
    injectable()
], LegacyFileInventoryCleanup);

;

export { LegacyFileInventoryCleanup };
