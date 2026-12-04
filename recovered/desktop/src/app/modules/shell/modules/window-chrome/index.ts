import { DesktopConfiguration } from '../../../configuration/index';
import { ShellWindowChromeNativeBinding } from './modules/native-binding/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellWindowChrome {
    prepare() {
        if (this.configuration.platform !== 'darwin') {
            return;
        }
        this.nativeBinding.prepare();
    }
    onPointerDownOutside(window, callback) {
        if (this.configuration.platform !== 'darwin') {
            return ()=>{};
        }
        return this.nativeBinding.onPointerDownOutside(window, callback);
    }
    applyAuthenticationMainWindow(window) {
        if (this.configuration.platform !== 'darwin') {
            return;
        }
        this.nativeBinding.applyAuthenticationMainWindow(window);
    }
    restoreApplicationMainWindow(window) {
        if (this.configuration.platform !== 'darwin') {
            return;
        }
        this.nativeBinding.restoreApplicationMainWindow(window);
    }
    setCursor(window, pointer) {
        if (this.configuration.platform !== 'darwin') {
            return;
        }
        this.nativeBinding.setCursor(window, pointer);
    }
    applyRoundedWindow(window, cornerRadius, cornerCurve) {
        if (this.configuration.platform !== 'darwin') {
            return;
        }
        if (cornerCurve) {
            this.nativeBinding.applyRoundedWindow(window, cornerRadius, cornerCurve);
        } else {
            this.nativeBinding.applyRoundedWindow(window, cornerRadius);
        }
    }
    setResizeConstraint(window, ratio, extra) {
        if (this.configuration.platform !== 'darwin') {
            return;
        }
        this.nativeBinding.setResizeConstraint(window, ratio, extra);
    }
    applyRoundedBackdrops(window, backdrops) {
        if (this.configuration.platform !== 'darwin') {
            return false;
        }
        this.nativeBinding.applyRoundedBackdrops(window, backdrops);
        return true;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellWindowChrome.prototype, "configuration", void 0);
__decorate([
    inject(ShellWindowChromeNativeBinding),
    __metadata("design:type", typeof ShellWindowChromeNativeBinding === "undefined" ? Object : ShellWindowChromeNativeBinding)
], ShellWindowChrome.prototype, "nativeBinding", void 0);
ShellWindowChrome = __decorate([
    injectable()
], ShellWindowChrome);

;

export { ShellWindowChrome };
