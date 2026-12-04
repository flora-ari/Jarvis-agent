import { isAccountCookieName } from './utils';
import { normalizeDomain } from './utils';
import { getCookieRemovalUrl } from './utils';
import { AccountConfig } from '../configuration/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class AccountCookiePolicy {
    owns(cookie) {
        if (!cookie.domain || !isAccountCookieName(cookie.name)) {
            return false;
        }
        const domain = normalizeDomain(cookie.domain);
        return this.config.current.authCookieDomains.some((allowed)=>normalizeDomain(allowed) === domain);
    }
    removalUrl(cookie) {
        return getCookieRemovalUrl(cookie);
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountCookiePolicy.prototype, "config", void 0);
AccountCookiePolicy = __decorate([
    injectable()
], AccountCookiePolicy);

;

export { AccountCookiePolicy };
