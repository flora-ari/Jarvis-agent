import { AccountShellService } from './modules/account/index';
import { FileCacheShellService } from './modules/file-cache/index';
import { ToolsShellService } from './modules/tools/index';
import { PermissionsShellService } from './modules/permissions/index';
import { SocketShellService } from './modules/socket/index';
import { PreferencesShellService } from './modules/preferences/index';
import { LogsShellService } from './modules/logs/index';
import { ShortcutsShellService } from './modules/shortcuts/index';
import { FeaturesShellService } from './modules/features/index';
import { RecordShellService } from './modules/record/index';
import { DeviceConnectorSyncShellService } from './modules/device-connector-sync/index';
import { UpdateShellService } from './modules/update/index';
import { DebugShellService } from './modules/debug/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';


















class ShellExtendedAspect {
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], ShellExtendedAspect.prototype, "account", void 0);
__decorate([
    inject(FileCacheShellService),
    __metadata("design:type", typeof FileCacheShellService === "undefined" ? Object : FileCacheShellService)
], ShellExtendedAspect.prototype, "fileCache", void 0);
__decorate([
    inject(ToolsShellService),
    __metadata("design:type", typeof ToolsShellService === "undefined" ? Object : ToolsShellService)
], ShellExtendedAspect.prototype, "tools", void 0);
__decorate([
    inject(PermissionsShellService),
    __metadata("design:type", typeof PermissionsShellService === "undefined" ? Object : PermissionsShellService)
], ShellExtendedAspect.prototype, "permissions", void 0);
__decorate([
    inject(SocketShellService),
    __metadata("design:type", typeof SocketShellService === "undefined" ? Object : SocketShellService)
], ShellExtendedAspect.prototype, "socket", void 0);
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], ShellExtendedAspect.prototype, "preferences", void 0);
__decorate([
    inject(LogsShellService),
    __metadata("design:type", typeof LogsShellService === "undefined" ? Object : LogsShellService)
], ShellExtendedAspect.prototype, "logs", void 0);
__decorate([
    inject(ShortcutsShellService),
    __metadata("design:type", typeof ShortcutsShellService === "undefined" ? Object : ShortcutsShellService)
], ShellExtendedAspect.prototype, "shortcuts", void 0);
__decorate([
    inject(FeaturesShellService),
    __metadata("design:type", typeof FeaturesShellService === "undefined" ? Object : FeaturesShellService)
], ShellExtendedAspect.prototype, "features", void 0);
__decorate([
    inject(RecordShellService),
    __metadata("design:type", typeof RecordShellService === "undefined" ? Object : RecordShellService)
], ShellExtendedAspect.prototype, "record", void 0);
__decorate([
    inject(DeviceConnectorSyncShellService),
    __metadata("design:type", typeof DeviceConnectorSyncShellService === "undefined" ? Object : DeviceConnectorSyncShellService)
], ShellExtendedAspect.prototype, "deviceConnectorSync", void 0);
__decorate([
    inject(UpdateShellService),
    __metadata("design:type", typeof UpdateShellService === "undefined" ? Object : UpdateShellService)
], ShellExtendedAspect.prototype, "update", void 0);
__decorate([
    inject(DebugShellService),
    __metadata("design:type", typeof DebugShellService === "undefined" ? Object : DebugShellService)
], ShellExtendedAspect.prototype, "debug", void 0);
ShellExtendedAspect = __decorate([
    injectable()
], ShellExtendedAspect);

;

export { ShellExtendedAspect };
