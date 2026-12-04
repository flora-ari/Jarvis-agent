import { ShellRequestHeaders } from '../../../request-headers/index';
import { ShellSecurity } from '../../../security/index';
import { ShellWebContentsTrust } from '../../../trust/index';
import { ShellUserAgent } from '../../../user-agent/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class ShellSurfaceWebContents {
    attach(window, surface) {
        this.security.configure(window);
        this.requestHeaders.configure(external_electron_.session.defaultSession);
        this.userAgent.configure(external_electron_.session.defaultSession, window.webContents);
        this.trust.attach(window.webContents, surface);
    }
    detach(webContents) {
        this.trust.detach(webContents);
    }
}
__decorate([
    inject(ShellRequestHeaders),
    __metadata("design:type", typeof ShellRequestHeaders === "undefined" ? Object : ShellRequestHeaders)
], ShellSurfaceWebContents.prototype, "requestHeaders", void 0);
__decorate([
    inject(ShellSecurity),
    __metadata("design:type", typeof ShellSecurity === "undefined" ? Object : ShellSecurity)
], ShellSurfaceWebContents.prototype, "security", void 0);
__decorate([
    inject(ShellWebContentsTrust),
    __metadata("design:type", typeof ShellWebContentsTrust === "undefined" ? Object : ShellWebContentsTrust)
], ShellSurfaceWebContents.prototype, "trust", void 0);
__decorate([
    inject(ShellUserAgent),
    __metadata("design:type", typeof ShellUserAgent === "undefined" ? Object : ShellUserAgent)
], ShellSurfaceWebContents.prototype, "userAgent", void 0);
ShellSurfaceWebContents = __decorate([
    injectable()
], ShellSurfaceWebContents);

;

export { ShellSurfaceWebContents };
