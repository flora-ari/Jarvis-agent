import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








const DESKTOP_FEATURES_STATE_FILE_NAME = 'desktop-features.json';
class DesktopFeaturesState {
    // Retain reset cleanup for obsolete recording overrides without reading or restoring them.
    async clear() {
        await Promise.all([
            (0,promises_.rm)(this.filePath, {
                force: true
            }),
            (0,promises_.rm)(this.temporaryPath, {
                force: true
            })
        ]);
    }
    get filePath() {
        return (0,external_node_path_.join)(this.configuration.application.getPath('userData'), DESKTOP_FEATURES_STATE_FILE_NAME);
    }
    get temporaryPath() {
        return `${this.filePath}.tmp`;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopFeaturesState.prototype, "configuration", void 0);
DesktopFeaturesState = __decorate([
    injectable()
], DesktopFeaturesState);

;

export { DESKTOP_FEATURES_STATE_FILE_NAME, DesktopFeaturesState };
