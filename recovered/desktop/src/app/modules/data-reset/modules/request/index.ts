import { getDesktopText } from '../../../../../modules/error-page/copy';
import { DesktopNetworkInspector } from '../../../node-network-inspection/index';
import { DesktopDataResetStagedUpdate } from '../staged-update/index';
import { DesktopDataResetState } from '../state/index';
import { ShellQuitState } from '../../../shell/modules/quit-state/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class DesktopDataResetRequest {
    constructor(){
        this.requestReset = async (beforeReset)=>{
            this.requestPromise ??= this.performRequest(beforeReset);
            const requested = await this.requestPromise;
            if (!requested) {
                this.requestPromise = undefined;
            }
            return requested;
        };
        this.performRequest = async (beforeReset)=>{
            const wasQuitting = this.quitState.isQuitting;
            try {
                this.state.request();
                await beforeReset?.();
                await this.stagedUpdate.clear();
                // Startup can fail after windows exist but before the Shell installs its
                // before-quit listener. Allow those windows to close during this restart.
                this.quitState.begin();
                // Reuse the normal reset restart: the next process clears the profile
                // before Session/Adapter/Native Host startup and restores inspection defaults.
                await this.networkInspector.reset();
                return true;
            } catch  {
                if (!wasQuitting) {
                    this.quitState.cancel();
                }
                const locale = external_electron_.app.isReady() ? external_electron_.app.getLocale() : external_electron_.app.getPreferredSystemLanguages()[0];
                external_electron_.dialog.showErrorBox(getDesktopText('desktop.errors.resetTitle', locale), getDesktopText('desktop.errors.resetFailed', locale));
                return false;
            }
        };
    }
}
__decorate([
    inject(DesktopNetworkInspector),
    __metadata("design:type", typeof DesktopNetworkInspector === "undefined" ? Object : DesktopNetworkInspector)
], DesktopDataResetRequest.prototype, "networkInspector", void 0);
__decorate([
    inject(DesktopDataResetStagedUpdate),
    __metadata("design:type", typeof DesktopDataResetStagedUpdate === "undefined" ? Object : DesktopDataResetStagedUpdate)
], DesktopDataResetRequest.prototype, "stagedUpdate", void 0);
__decorate([
    inject(DesktopDataResetState),
    __metadata("design:type", typeof DesktopDataResetState === "undefined" ? Object : DesktopDataResetState)
], DesktopDataResetRequest.prototype, "state", void 0);
__decorate([
    inject(ShellQuitState),
    __metadata("design:type", typeof ShellQuitState === "undefined" ? Object : ShellQuitState)
], DesktopDataResetRequest.prototype, "quitState", void 0);
DesktopDataResetRequest = __decorate([
    injectable()
], DesktopDataResetRequest);

;

export { DesktopDataResetRequest };
