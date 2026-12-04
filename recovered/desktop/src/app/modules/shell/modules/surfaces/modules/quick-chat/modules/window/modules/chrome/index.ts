import { ShellWindowChrome } from '../../../../../../../window-chrome/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellQuickChatWindowChrome {
    apply(window) {
        this.windowChrome.applyRoundedWindow(window, (/* inlined export .QUICK_CHAT_WINDOW_CORNER_RADIUS_DIP */28));
    }
}
__decorate([
    inject(ShellWindowChrome),
    __metadata("design:type", typeof ShellWindowChrome === "undefined" ? Object : ShellWindowChrome)
], ShellQuickChatWindowChrome.prototype, "windowChrome", void 0);
ShellQuickChatWindowChrome = __decorate([
    injectable()
], ShellQuickChatWindowChrome);

;

export { ShellQuickChatWindowChrome };
