import { ShellWindowChrome } from '../../../../../../../window-chrome/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';






class ShellMainWindowChrome {
    apply(window, authentication) {
        if (authentication) {
            this.windowChrome.applyAuthenticationMainWindow(window);
            return;
        }
        this.windowChrome.restoreApplicationMainWindow(window);
    }
}
__decorate([
    inject(ShellWindowChrome),
    __metadata("design:type", typeof ShellWindowChrome === "undefined" ? Object : ShellWindowChrome)
], ShellMainWindowChrome.prototype, "windowChrome", void 0);
ShellMainWindowChrome = __decorate([
    injectable()
], ShellMainWindowChrome);

;

export { ShellMainWindowChrome };
