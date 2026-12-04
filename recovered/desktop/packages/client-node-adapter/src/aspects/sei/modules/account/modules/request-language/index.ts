import { toAcceptLanguage } from '../../../../../../../../language/src/index';
import { normalizeLanguage } from './utils';
import { resolveSupportedLanguage } from '../../../../../../../../language/src/index';
import { AccountConfig } from '../configuration/index';
import { CROSS_PLATFORM_INTERFACE } from '../../../../../../consts/identifiers';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';




/// <reference path="../../../../../../typings/vars.d.ts" />







class AccountRequestLanguage {
    /** 当前产品 UI 语言的 `Accept-Language` 取值。 */ async get(signal) {
        return toAcceptLanguage(await this.language(signal));
    }
    /**
   * 当前产品 UI 语言。Native 自绘界面等非 HTTP 消费方用它，不必从
   * `Accept-Language` 串反解析（多值串会让繁体被误判为简体）。
   */ async language(signal) {
        signal?.throwIfAborted();
        if (true) {
            return 'zh';
        }
        // removed by dead control flow
{}
        // removed by dead control flow
{}
        // removed by dead control flow
{}
        // removed by dead control flow
{}
    }
    async resolve() {
        const { webOrigin, webSessionMirrorOrigin } = this.config.current;
        const url = new URL('/', webSessionMirrorOrigin ?? webOrigin).href;
        try {
            const cookies = await external_electron_.session.defaultSession.cookies.get({
                url,
                name: 'i18next'
            });
            const language = normalizeLanguage(cookies.find((cookie)=>cookie.name === 'i18next' && !cookie.httpOnly)?.value);
            if (language) {
                return resolveSupportedLanguage(language);
            }
        } catch  {
        // A missing or temporarily unavailable language cookie falls back to the host locale.
        }
        try {
            const { locale } = await this.cpi.system.getSystemInfo();
            return resolveSupportedLanguage(normalizeLanguage(locale) ?? 'en');
        } catch  {
            // Language resolution must not prevent authentication when the Native Host is unavailable.
            return 'en';
        }
    }
    async headers(input, init) {
        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        const signal = init?.signal === undefined && input instanceof Request ? input.signal : init?.signal;
        headers.set('Accept-Language', await this.get(signal ?? undefined));
        return headers;
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountRequestLanguage.prototype, "config", void 0);
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof AccountCpi === "undefined" ? Object : AccountCpi)
], AccountRequestLanguage.prototype, "cpi", void 0);
AccountRequestLanguage = __decorate([
    injectable()
], AccountRequestLanguage);

;

export { AccountRequestLanguage };
