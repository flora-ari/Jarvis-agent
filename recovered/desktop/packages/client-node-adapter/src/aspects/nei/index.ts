import { AccountNativeService } from './modules/account/index';
import { ToolsNativeService } from './modules/tools/index';
import { PreferencesNativeService } from './modules/preferences/index';
import { LogsNativeService } from './modules/logs/index';
import { ShortcutsNativeService } from './modules/shortcuts/index';
import { FeaturesNativeService } from './modules/features/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class NativeExtendedAspect {
}
__decorate([
    inject(AccountNativeService),
    __metadata("design:type", typeof AccountNativeService === "undefined" ? Object : AccountNativeService)
], NativeExtendedAspect.prototype, "account", void 0);
__decorate([
    inject(ToolsNativeService),
    __metadata("design:type", typeof ToolsNativeService === "undefined" ? Object : ToolsNativeService)
], NativeExtendedAspect.prototype, "tools", void 0);
__decorate([
    inject(PreferencesNativeService),
    __metadata("design:type", typeof PreferencesNativeService === "undefined" ? Object : PreferencesNativeService)
], NativeExtendedAspect.prototype, "preferences", void 0);
__decorate([
    inject(LogsNativeService),
    __metadata("design:type", typeof LogsNativeService === "undefined" ? Object : LogsNativeService)
], NativeExtendedAspect.prototype, "logs", void 0);
__decorate([
    inject(ShortcutsNativeService),
    __metadata("design:type", typeof ShortcutsNativeService === "undefined" ? Object : ShortcutsNativeService)
], NativeExtendedAspect.prototype, "shortcuts", void 0);
__decorate([
    inject(FeaturesNativeService),
    __metadata("design:type", typeof FeaturesNativeService === "undefined" ? Object : FeaturesNativeService)
], NativeExtendedAspect.prototype, "features", void 0);
NativeExtendedAspect = __decorate([
    injectable()
], NativeExtendedAspect);

;

export { NativeExtendedAspect };
