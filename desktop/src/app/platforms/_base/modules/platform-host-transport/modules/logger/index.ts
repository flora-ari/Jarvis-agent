import { base_LogLevel } from '../../../../../../../../packages/platform-interface/contract/base';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class PlatformHostLogger {
    attachLogs(logs) {
        this.logs = logs;
        if (this.spawnFallback) {
            this.reportSpawnFallback(this.spawnFallback);
        }
    }
    warn(message) {
        console.warn(message);
    }
    reportSpawnFallback(payload) {
        // Startup precedes attachLogs. Retain the bounded monitor evidence for delivery once ready.
        this.spawnFallback = this.logs ? undefined : payload;
        this.pushReport('desktop_native_host_monitor_spawn_fallback', base_LogLevel.Warning, payload);
    }
    reportFailure(payload) {
        if (this.failureId !== undefined) {
            return;
        }
        this.failureId = (0,external_node_crypto_.randomUUID)();
        this.pushReport('desktop_native_host_transport_failed', base_LogLevel.Error, payload, true);
    }
    reportExited(payload) {
        if (this.failureId === undefined || this.reportedExit) {
            return;
        }
        this.reportedExit = true;
        this.pushReport('desktop_native_host_transport_exited', base_LogLevel.Warning, payload);
    }
    reportEvidence(payload) {
        if (this.failureId === undefined || this.evidenceReports >= 8) {
            return;
        }
        this.evidenceReports += 1;
        this.pushReport('desktop_native_host_transport_evidence', base_LogLevel.Warning, payload);
    }
    async pushReport(id, level, payload, issue = false) {
        let correlatedPayload;
        try {
            correlatedPayload = id === 'desktop_native_host_monitor_spawn_fallback' ? payload : {
                ...payload,
                failureId: this.failureId
            };
        } catch  {
            // Optional correlation must not expose an unhandled rejection during cleanup.
            return;
        }
        try {
            if (this.logs) {
                // Default routing is local only. Final outcomes stay Logs and correlate to the first Issue.
                await this.logs.push({
                    id,
                    issue,
                    ...issue ? {} : {
                        target: (/* inlined export .PushTarget.Sentry */"sentry")
                    },
                    level,
                    payload: correlatedPayload
                });
                return;
            }
        } catch  {
        // Native failure reporting uses only Node Logs and cannot delay transport shutdown.
        }
        try {
            this.warn(`[platform-host] ${id} ${JSON.stringify(correlatedPayload)}`);
        } catch  {
        // Console capture may also be unavailable during shutdown.
        }
    }
    constructor(){
        this.reportedExit = false;
        this.evidenceReports = 0;
    }
}
PlatformHostLogger = __decorate([
    injectable()
], PlatformHostLogger);

;

export { PlatformHostLogger };
