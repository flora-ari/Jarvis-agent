import { sampleRendererMemory } from './renderer';
import { sampleNativeMemory } from './native';
import { DesktopWebRuntimeDiagnostics } from '../web-runtime/modules/runtime-diagnostics/index';
import { PlatformHostTransport } from '../../platforms/_base/modules/platform-host-transport/index';
import { DesktopNativeMemoryReader } from './native-binding';
import { SelectedDesktopPlatform } from '../../platforms/win32/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class DesktopMemoryDiagnostics {
    readProcessFootprints(pids) {
        return this.nativeMemory.readProcessFootprints(pids);
    }
    async collect(request) {
        const renderers = external_electron_.webContents.getAllWebContents();
        const observations = await Promise.all([
            this.runtime.collectMemory(request),
            this.collectNative(),
            ...renderers.slice(0, 64).map((contents)=>sampleRendererMemory(contents, request))
        ]);
        return [
            ...observations.flat(),
            ...renderers.length > 64 ? [
                {
                    role: 'renderer',
                    source: 'renderer_process',
                    sampledAt: Date.now(),
                    status: 'truncated'
                }
            ] : []
        ];
    }
    async collectNative() {
        try {
            const childPid = this.nativeHost.processId;
            const pid = this.nativeHost.nativeProcessIdForDiagnostics;
            const nativeLookup = this.nativeMemory.readNativeHostMemory(pid);
            const queryNativeProcessMemory = this.platform.queryNativeProcessMemory;
            const sample = nativeLookup.available && nativeLookup.observation ? nativeLookup.observation : typeof queryNativeProcessMemory === 'function' ? await sampleNativeMemory(pid, {
                queryWindowsProcessMemory: (targetPid)=>queryNativeProcessMemory.call(this.platform, targetPid)
            }) : await sampleNativeMemory(pid);
            if (this.nativeHost.processId === childPid && this.nativeHost.nativeProcessIdForDiagnostics === pid) {
                return sample;
            }
        } catch  {
        // Startup, restart and shutdown can leave no live Native Host to sample.
        }
        return {
            role: 'native_host',
            source: 'native_process',
            sampledAt: Date.now(),
            status: 'unavailable'
        };
    }
}
__decorate([
    inject(DesktopWebRuntimeDiagnostics),
    __metadata("design:type", typeof DesktopWebRuntimeDiagnostics === "undefined" ? Object : DesktopWebRuntimeDiagnostics)
], DesktopMemoryDiagnostics.prototype, "runtime", void 0);
__decorate([
    inject(PlatformHostTransport),
    __metadata("design:type", typeof PlatformHostTransport === "undefined" ? Object : PlatformHostTransport)
], DesktopMemoryDiagnostics.prototype, "nativeHost", void 0);
__decorate([
    inject(DesktopNativeMemoryReader),
    __metadata("design:type", typeof DesktopNativeMemoryReader === "undefined" ? Object : DesktopNativeMemoryReader)
], DesktopMemoryDiagnostics.prototype, "nativeMemory", void 0);
__decorate([
    inject(SelectedDesktopPlatform),
    __metadata("design:type", typeof IDesktopPlatform === "undefined" ? Object : IDesktopPlatform)
], DesktopMemoryDiagnostics.prototype, "platform", void 0);
DesktopMemoryDiagnostics = __decorate([
    injectable()
], DesktopMemoryDiagnostics);

;

export { DesktopMemoryDiagnostics };
