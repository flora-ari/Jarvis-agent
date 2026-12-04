import { showApplicationDock } from '../../../../../utils/application-dock/index';
import { ShellZoom } from '../zoom/index';
import { ShellLogUploadPanel } from '../log-upload/index';
import { ShellDebugPanel } from '../debug-panel/index';
import { ShellErrorPage } from '../error-page/index';
import { DesktopPreflight } from '../../../preflight/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ShellReadiness {
    prepare() {
        this.preflight.run();
    }
    async whenReady() {
        if (!this.result) {
            this.result = this.initialize();
        }
        await this.result;
    }
    async initialize() {
        const application = this.preflight.application;
        await application.whenReady();
        await showApplicationDock(application);
        this.zoom.install();
        this.errorPage.install();
        await this.logUpload.install();
        await this.debugPanel.install();
    }
}
__decorate([
    inject(ShellZoom),
    __metadata("design:type", typeof ShellZoom === "undefined" ? Object : ShellZoom)
], ShellReadiness.prototype, "zoom", void 0);
__decorate([
    inject(ShellLogUploadPanel),
    __metadata("design:type", typeof ShellLogUploadPanel === "undefined" ? Object : ShellLogUploadPanel)
], ShellReadiness.prototype, "logUpload", void 0);
__decorate([
    inject(ShellDebugPanel),
    __metadata("design:type", typeof ShellDebugPanel === "undefined" ? Object : ShellDebugPanel)
], ShellReadiness.prototype, "debugPanel", void 0);
__decorate([
    inject(ShellErrorPage),
    __metadata("design:type", typeof ShellErrorPage === "undefined" ? Object : ShellErrorPage)
], ShellReadiness.prototype, "errorPage", void 0);
__decorate([
    inject(DesktopPreflight),
    __metadata("design:type", typeof DesktopPreflight === "undefined" ? Object : DesktopPreflight)
], ShellReadiness.prototype, "preflight", void 0);
ShellReadiness = __decorate([
    injectable()
], ShellReadiness);

;

export { ShellReadiness };
