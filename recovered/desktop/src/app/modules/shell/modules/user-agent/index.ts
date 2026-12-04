import { createDesktopUserAgent } from './utils';
import { DesktopConfiguration } from '../../../configuration/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellUserAgent {
    configure(browserSession, webContents) {
        const userAgent = createDesktopUserAgent(this.configuration.application.getVersion(), process.versions.chrome, this.configuration.platform);
        browserSession.setUserAgent(userAgent);
        webContents.setUserAgent(userAgent);
        return userAgent;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellUserAgent.prototype, "configuration", void 0);
ShellUserAgent = __decorate([
    injectable()
], ShellUserAgent);

;

export { ShellUserAgent };
