import { AudioPlaybackWebService } from './modules/audio-playback/index';
import { BrowserViewerWebService } from './modules/browser-viewer/index';
import { FileCacheWebService } from './modules/file-cache/index';
import { RuntimeWebService } from './modules/runtime/index';
import { AccountWebService } from './modules/account/index';
import { ShellWebService } from './modules/shell/index';
import { ToolsWebService } from './modules/tools/index';
import { PermissionsWebService } from './modules/permissions/index';
import { SocketWebService } from './modules/socket/index';
import { PreferencesWebService } from './modules/preferences/index';
import { LogsWebService } from './modules/logs/index';
import { ShortcutsWebService } from './modules/shortcuts/index';
import { FeaturesWebService } from './modules/features/index';
import { RecordWebService } from './modules/record/index';
import { UpdateWebService } from './modules/update/index';
import { DebugWebService } from './modules/debug/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';





















class WebExtendedAspect {
}
__decorate([
    inject(AudioPlaybackWebService),
    __metadata("design:type", typeof AudioPlaybackWebService === "undefined" ? Object : AudioPlaybackWebService)
], WebExtendedAspect.prototype, "audioPlayback", void 0);
__decorate([
    inject(BrowserViewerWebService),
    __metadata("design:type", typeof BrowserViewerWebService === "undefined" ? Object : BrowserViewerWebService)
], WebExtendedAspect.prototype, "browserViewer", void 0);
__decorate([
    inject(FileCacheWebService),
    __metadata("design:type", typeof FileCacheWebService === "undefined" ? Object : FileCacheWebService)
], WebExtendedAspect.prototype, "fileCache", void 0);
__decorate([
    inject(RuntimeWebService),
    __metadata("design:type", typeof RuntimeWebService === "undefined" ? Object : RuntimeWebService)
], WebExtendedAspect.prototype, "runtime", void 0);
__decorate([
    inject(AccountWebService),
    __metadata("design:type", typeof AccountWebService === "undefined" ? Object : AccountWebService)
], WebExtendedAspect.prototype, "account", void 0);
__decorate([
    inject(ShellWebService),
    __metadata("design:type", typeof ShellWebService === "undefined" ? Object : ShellWebService)
], WebExtendedAspect.prototype, "shell", void 0);
__decorate([
    inject(ToolsWebService),
    __metadata("design:type", typeof ToolsWebService === "undefined" ? Object : ToolsWebService)
], WebExtendedAspect.prototype, "tools", void 0);
__decorate([
    inject(PermissionsWebService),
    __metadata("design:type", typeof PermissionsWebService === "undefined" ? Object : PermissionsWebService)
], WebExtendedAspect.prototype, "permissions", void 0);
__decorate([
    inject(SocketWebService),
    __metadata("design:type", typeof SocketWebService === "undefined" ? Object : SocketWebService)
], WebExtendedAspect.prototype, "socket", void 0);
__decorate([
    inject(PreferencesWebService),
    __metadata("design:type", typeof PreferencesWebService === "undefined" ? Object : PreferencesWebService)
], WebExtendedAspect.prototype, "preferences", void 0);
__decorate([
    inject(LogsWebService),
    __metadata("design:type", typeof LogsWebService === "undefined" ? Object : LogsWebService)
], WebExtendedAspect.prototype, "logs", void 0);
__decorate([
    inject(ShortcutsWebService),
    __metadata("design:type", typeof ShortcutsWebService === "undefined" ? Object : ShortcutsWebService)
], WebExtendedAspect.prototype, "shortcuts", void 0);
__decorate([
    inject(FeaturesWebService),
    __metadata("design:type", typeof FeaturesWebService === "undefined" ? Object : FeaturesWebService)
], WebExtendedAspect.prototype, "features", void 0);
__decorate([
    inject(RecordWebService),
    __metadata("design:type", typeof RecordWebService === "undefined" ? Object : RecordWebService)
], WebExtendedAspect.prototype, "record", void 0);
__decorate([
    inject(UpdateWebService),
    __metadata("design:type", typeof UpdateWebService === "undefined" ? Object : UpdateWebService)
], WebExtendedAspect.prototype, "update", void 0);
__decorate([
    inject(DebugWebService),
    __metadata("design:type", typeof DebugWebService === "undefined" ? Object : DebugWebService)
], WebExtendedAspect.prototype, "debug", void 0);
WebExtendedAspect = __decorate([
    injectable()
], WebExtendedAspect);

;

export { WebExtendedAspect };
