import { utils_isAllowedExternalUrl } from './utils';
import { resolveExternalBrowserUrl } from './utils';
import { ShellWebContext } from '../web-context/index';
import { DesktopProtocolRegistration } from '../../../protocol-registration/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class ShellExternalBrowser {
    async open(url) {
        if (!utils_isAllowedExternalUrl(url)) {
            throw new TypeError('Shell external URL must use HTTP or HTTPS');
        }
        const { canonicalWebOrigin, webOrigin } = this.context.current;
        const externalUrl = resolveExternalBrowserUrl(url, webOrigin, canonicalWebOrigin);
        await this.protocolRegistration.registerForAuthorization(externalUrl);
        await external_electron_.shell.openExternal(externalUrl);
    }
    tryOpen(url) {
        if (!utils_isAllowedExternalUrl(url)) {
            return false;
        }
        this.openIgnoringFailure(url);
        return true;
    }
    async openIgnoringFailure(url) {
        try {
            await this.open(url);
        } catch  {
        // A failed system-browser handoff must not create a less trusted Electron fallback.
        }
    }
}
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellExternalBrowser.prototype, "context", void 0);
__decorate([
    inject(DesktopProtocolRegistration),
    __metadata("design:type", typeof DesktopProtocolRegistration === "undefined" ? Object : DesktopProtocolRegistration)
], ShellExternalBrowser.prototype, "protocolRegistration", void 0);
ShellExternalBrowser = __decorate([
    injectable()
], ShellExternalBrowser);

;

export { ShellExternalBrowser };
