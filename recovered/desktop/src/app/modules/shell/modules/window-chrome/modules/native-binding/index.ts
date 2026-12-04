import { isWindowChromeNativeBinding } from './utils';
import { DesktopAssets } from '../../../../../assets/index';
import * as external_node_module_namespaceObject from 'node:module';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellWindowChromeNativeBinding {
    prepare() {
        this.resolveBinding();
    }
    onPointerDownOutside(window, callback) {
        const binding = this.resolveBinding();
        const nativeWindowHandle = window.getNativeWindowHandle();
        let active = true;
        const subscriptionId = binding.onPointerDownOutside(nativeWindowHandle, ()=>{
            if (!active) {
                return;
            }
            active = false;
            callback();
        });
        return ()=>{
            if (!active) {
                return;
            }
            active = false;
            // Native removes its monitors before delivery. Disposal also cancels a
            // queued notification if another close path settled the menu first.
            binding.removePointerDownOutside(subscriptionId);
        };
    }
    applyAuthenticationMainWindow(window) {
        const binding = this.resolveBinding();
        const nativeWindowHandle = window.getNativeWindowHandle();
        binding.applyAuthenticationMainWindowChrome(nativeWindowHandle);
    }
    restoreApplicationMainWindow(window) {
        const binding = this.resolveBinding();
        const nativeWindowHandle = window.getNativeWindowHandle();
        binding.restoreApplicationMainWindowChrome(nativeWindowHandle);
    }
    applyRoundedWindow(window, cornerRadius, cornerCurve) {
        const binding = this.resolveBinding();
        const nativeWindowHandle = window.getNativeWindowHandle();
        if (cornerCurve) {
            binding.applyRoundedWindowChrome(nativeWindowHandle, cornerRadius, cornerCurve);
        } else {
            binding.applyRoundedWindowChrome(nativeWindowHandle, cornerRadius);
        }
    }
    setCursor(window, pointer) {
        const binding = this.resolveBinding();
        const nativeWindowHandle = window.getNativeWindowHandle();
        binding.setWindowCursor(nativeWindowHandle, pointer);
    }
    applyRoundedBackdrops(window, backdrops) {
        const binding = this.resolveBinding();
        const nativeWindowHandle = window.getNativeWindowHandle();
        binding.applyRoundedBackdrops(nativeWindowHandle, backdrops);
    }
    setResizeConstraint(window, ratio, extra) {
        this.resolveBinding().setWindowResizeConstraint(window.getNativeWindowHandle(), ratio, extra.width, extra.height);
    }
    resolveBinding() {
        if (this.binding) {
            return this.binding;
        }
        const path = this.assets.windowChromePath;
        const requireNativeBinding = (0,external_node_module_namespaceObject.createRequire)(path);
        const binding = requireNativeBinding(path);
        if (!isWindowChromeNativeBinding(binding)) {
            throw new Error(`Invalid macOS window chrome binding: ${path}`);
        }
        this.binding = binding;
        return binding;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellWindowChromeNativeBinding.prototype, "assets", void 0);
ShellWindowChromeNativeBinding = __decorate([
    injectable()
], ShellWindowChromeNativeBinding);

;

export { ShellWindowChromeNativeBinding };
