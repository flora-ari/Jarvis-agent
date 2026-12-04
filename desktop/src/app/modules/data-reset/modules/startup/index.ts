import { DesktopConfiguration } from '../../../configuration/index';
import { DesktopDataResetFiles } from './modules/files/index';
import { DesktopDataResetState } from '../state/index';
import { DesktopDataResetStagedUpdate } from '../staged-update/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class DesktopDataResetStartup {
    prepare() {
        if (!this.state.pending) {
            return false;
        }
        // Invalidate and isolate the old installer before changing the profile. Keep
        // this barrier synchronous so Chromium cannot open the profile in between.
        this.stagedUpdate.prepare();
        if (!this.state.profileCleared) {
            this.files.clear();
            this.state.markProfileCleared();
        }
        this.configuration.markProfileReset();
        return true;
    }
    complete() {
        this.state.complete();
    }
    async clearStagedUpdate() {
        await this.stagedUpdate.cleanup();
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopDataResetStartup.prototype, "configuration", void 0);
__decorate([
    inject(DesktopDataResetFiles),
    __metadata("design:type", typeof DesktopDataResetFiles === "undefined" ? Object : DesktopDataResetFiles)
], DesktopDataResetStartup.prototype, "files", void 0);
__decorate([
    inject(DesktopDataResetState),
    __metadata("design:type", typeof DesktopDataResetState === "undefined" ? Object : DesktopDataResetState)
], DesktopDataResetStartup.prototype, "state", void 0);
__decorate([
    inject(DesktopDataResetStagedUpdate),
    __metadata("design:type", typeof DesktopDataResetStagedUpdate === "undefined" ? Object : DesktopDataResetStagedUpdate)
], DesktopDataResetStartup.prototype, "stagedUpdate", void 0);
DesktopDataResetStartup = __decorate([
    injectable()
], DesktopDataResetStartup);

;

export { DesktopDataResetStartup };
