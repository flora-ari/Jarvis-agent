import { ShortcutsShellService } from '../../../sei/modules/shortcuts/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShortcutsNativeService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    listShortcuts() {
        return this.shell.listShortcuts();
    }
    setShortcutBinding(params) {
        const { shortcutId, binding } = params;
        return this.shell.setShortcutBinding({
            shortcutId,
            binding
        });
    }
}
__decorate([
    inject(ShortcutsShellService),
    __metadata("design:type", typeof ShortcutsShellService === "undefined" ? Object : ShortcutsShellService)
], ShortcutsNativeService.prototype, "shell", void 0);
ShortcutsNativeService = __decorate([
    logCalls(),
    injectable()
], ShortcutsNativeService);

;

export { ShortcutsNativeService };
