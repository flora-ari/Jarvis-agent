import { SelectedDesktopPlatform } from '../../platforms/win32/index';
import { DesktopWebRuntimeDiagnostics } from '../web-runtime/modules/runtime-diagnostics/index';
import { DESKTOP_MAIN_APP_OPTIONS } from '../../consts';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';









class DesktopStartupDiagnostics {
    get attemptId() {
        return this.options?.launchAttemptId ?? this.fallbackAttemptId;
    }
    enter(stage) {
        this.stage = stage;
        this.stageStartedAt = performance.now();
    }
    fail(error) {
        if (this.failedAt !== undefined) {
            return;
        }
        this.failure = error;
        this.failedAt = performance.now();
        try {
            const snapshot = this.platform.getStartupDiagnostics?.();
            if (snapshot) {
                const baseline = {
                    ...snapshot
                };
                // Post-failure file/stdio observations remain supplemental even if another
                // failure reporter already waited for them.
                for (const key of Object.keys(baseline)){
                    if (key.startsWith('nativeHostSpawnProbe') || key.startsWith('nativeHostLinuxPostTermination')) {
                        Reflect.deleteProperty(baseline, key);
                    }
                }
                this.nativeHostAtFailure = Object.freeze(baseline);
            }
        } catch  {
        // An optional diagnostic observer must preserve the original failure.
        }
    }
    getSnapshot() {
        const now = this.failedAt ?? performance.now();
        let nativeHost;
        let webRuntime = {};
        try {
            webRuntime = this.webRuntime.getStartupSnapshot();
        } catch  {
        // Runtime observation must never replace a startup failure.
        }
        try {
            nativeHost = this.platform.getStartupDiagnostics?.();
        } catch  {
        // Preserve stage/error evidence even if Native diagnostics are unavailable.
        }
        return {
            ...webRuntime,
            attemptId: this.attemptId,
            stage: this.stage,
            elapsedMs: Math.max(0, Math.round(now - this.startedAt)),
            stageElapsedMs: Math.max(0, Math.round(now - this.stageStartedAt)),
            ...this.failure === undefined ? {} : {
                error: this.failure
            },
            ...this.nativeHostAtFailure ? {
                nativeHostAtFailure: this.nativeHostAtFailure
            } : {},
            ...nativeHost ? {
                nativeHost
            } : {}
        };
    }
    constructor(){
        this.fallbackAttemptId = (0,external_node_crypto_.randomUUID)();
        this.startedAt = performance.now();
        this.stageStartedAt = this.startedAt;
        this.stage = 'configuration';
    }
}
__decorate([
    inject(SelectedDesktopPlatform),
    __metadata("design:type", typeof IDesktopPlatform === "undefined" ? Object : IDesktopPlatform)
], DesktopStartupDiagnostics.prototype, "platform", void 0);
__decorate([
    inject(DesktopWebRuntimeDiagnostics),
    __metadata("design:type", typeof DesktopWebRuntimeDiagnostics === "undefined" ? Object : DesktopWebRuntimeDiagnostics)
], DesktopStartupDiagnostics.prototype, "webRuntime", void 0);
__decorate([
    inject(DESKTOP_MAIN_APP_OPTIONS),
    optional_optional(),
    __metadata("design:type", typeof DesktopMainAppOptions === "undefined" ? Object : DesktopMainAppOptions)
], DesktopStartupDiagnostics.prototype, "options", void 0);
DesktopStartupDiagnostics = __decorate([
    injectable()
], DesktopStartupDiagnostics);

;

export { DesktopStartupDiagnostics };
