import { toAcceptLanguage } from '../../../../packages/language/src/index';
import { utils_normalizeLanguage } from './utils';
import { ClientNodeAdapter } from '../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopConfiguration } from '../configuration/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class DesktopRequestLanguage {
    async get() {
        if (true) {
            return toAcceptLanguage('zh');
        }
        // removed by dead control flow
{}
        // removed by dead control flow
{}
        // removed by dead control flow
{}
    }
    async resolve() {
        const { environment } = this.nodeAdapter.sei.account.runtimeSnapshot;
        const { webSessionMirrorOrigin } = this.configuration.accountConfig[environment];
        try {
            const cookies = await external_electron_.session.defaultSession.cookies.get({
                name: 'i18next',
                url: new URL('/', webSessionMirrorOrigin).href
            });
            const language = utils_normalizeLanguage(cookies.find((cookie)=>cookie.name === 'i18next' && !cookie.httpOnly)?.value);
            if (language) {
                return toAcceptLanguage(language);
            }
        } catch  {
        // Startup and temporarily unavailable cookie stores use the local UI language.
        }
        return toAcceptLanguage(this.configuration.application.getLocale());
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopRequestLanguage.prototype, "nodeAdapter", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopRequestLanguage.prototype, "configuration", void 0);
DesktopRequestLanguage = __decorate([
    injectable()
], DesktopRequestLanguage);

;

export { DesktopRequestLanguage };
