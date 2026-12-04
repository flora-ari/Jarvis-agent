import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { base_LogLevel } from '../../../../../../platform-interface/contract/base';
import { CROSS_PLATFORM_INTERFACE } from '../../../../consts/identifiers';
import { LogsShellService } from '../../../sei/modules/logs/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class AudioPlaybackWebService extends readonly_events_ReadonlyEvents {
    async invoke(operation, playbackId, call) {
        const traceId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(playbackId) ? playbackId : 'unknown';
        try {
            await call();
        } catch (err) {
            const failure = err;
            const code = Object.values(base_InterfaceErrorCode).includes(failure?.code) ? failure.code : base_InterfaceErrorCode.Internal;
            if (code !== base_InterfaceErrorCode.Conflict && code !== base_InterfaceErrorCode.Cancelled) {
                // Allowlisted numeric device diagnostics only; hosts may return sensitive system text.
                const deviceCode = typeof failure?.message === 'string' ? failure.message.match(/(?:HRESULT|OSStatus|pulse_errno) [-\da-fA-F]+/)?.[0] : undefined;
                void this.logs.pushFrom('node', {
                    id: 'audio.playback.device_failed',
                    issue: true,
                    target: [
                        (/* inlined export .PushTarget.File */"file"),
                        (/* inlined export .PushTarget.Sentry */"sentry")
                    ],
                    level: base_LogLevel.Error,
                    payload: {
                        playbackId: traceId,
                        operation,
                        code,
                        ...deviceCode && {
                            deviceCode
                        }
                    }
                }).catch(()=>{});
            }
            throw err;
        }
        if (operation === 'open' || operation === 'stop') {
            void this.logs.pushFrom('node', {
                id: 'audio.playback.device_' + operation,
                target: (/* inlined export .PushTarget.File */"file"),
                level: base_LogLevel.Info,
                payload: {
                    playbackId: traceId
                }
            }).catch(()=>{});
        }
    }
    open(p) {
        return this.invoke('open', p.playbackId, ()=>this.cpi.audioPlayback.open(p));
    }
    write(p) {
        return this.invoke('write', p.playbackId, ()=>this.cpi.audioPlayback.write(p));
    }
    configure(p) {
        return this.invoke('configure', p.playbackId, ()=>this.cpi.audioPlayback.configure(p));
    }
    drain(p) {
        return this.invoke('drain', p.playbackId, ()=>this.cpi.audioPlayback.drain(p));
    }
    stop(p) {
        return this.invoke('stop', p.playbackId, ()=>this.cpi.audioPlayback.stop(p));
    }
}
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof ICrossPlatformInterface === "undefined" ? Object : ICrossPlatformInterface)
], AudioPlaybackWebService.prototype, "cpi", void 0);
__decorate([
    inject(LogsShellService),
    __metadata("design:type", typeof LogsShellService === "undefined" ? Object : LogsShellService)
], AudioPlaybackWebService.prototype, "logs", void 0);
AudioPlaybackWebService = __decorate([
    injectable()
], AudioPlaybackWebService);

;

export { AudioPlaybackWebService };
