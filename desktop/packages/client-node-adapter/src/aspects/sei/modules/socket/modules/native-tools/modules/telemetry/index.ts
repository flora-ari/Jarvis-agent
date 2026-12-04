import { classifyToolInvocation } from './utils';
import { TOOL_INVOCATION_ANOMALY_LOG_ID } from '../../../../../logs/modules/tool-invocation-diagnostics/identity';
import { resolveDesktopToolAnomalyIdentity } from '../../../../../logs/modules/tool-invocation-diagnostics/identity';
import { TOOL_ISSUE_LIMIT_WINDOW_MS } from './consts';
import { NATIVE_TOOLS_TELEMETRY_LOGS } from './consts';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';









class SocketNativeToolsTelemetry {
    observe(sample) {
        if (!this.logs) {
            return;
        }
        const classified = classifyToolInvocation(sample);
        this.deliver(classified);
    }
    async deliver(classified) {
        const logs = this.logs;
        if (!logs) {
            return;
        }
        const tasks = [];
        if (typeof logs.pushMetrics === 'function') {
            tasks.push(this.pushMetricsSafely(logs, classified));
        }
        if (classified.shouldReportLog && typeof logs.push === 'function') {
            const { reportIssue, throttled } = this.decideIssueEmission(classified);
            const payload = throttled ? {
                ...classified.anomalyPayload,
                issue_throttled: true
            } : {
                ...classified.anomalyPayload
            };
            tasks.push(this.pushAnomalyLogSafely(logs, classified, payload, reportIssue));
        }
        if (tasks.length === 0) {
            return;
        }
        await Promise.allSettled(tasks);
    }
    async pushMetricsSafely(logs, classified) {
        try {
            await logs.pushMetrics({
                metrics: classified.metrics,
                attributes: classified.metricAttributes
            });
        } catch  {
        // Telemetry failures must never impact remote tool execution.
        }
    }
    async pushAnomalyLogSafely(logs, classified, payload, reportIssue) {
        try {
            await logs.push({
                id: TOOL_INVOCATION_ANOMALY_LOG_ID,
                level: classified.logLevel,
                payload,
                target: (/* inlined export .PushTarget.Sentry */"sentry"),
                ...reportIssue ? {
                    issue: true
                } : {}
            });
        } catch  {
        // Telemetry failures must never impact remote tool execution.
        }
    }
    decideIssueEmission(classified) {
        if (!classified.shouldReportIssue) {
            return {
                reportIssue: false,
                throttled: false
            };
        }
        const identity = resolveDesktopToolAnomalyIdentity(TOOL_INVOCATION_ANOMALY_LOG_ID, classified.anomalyPayload);
        if (identity === undefined) {
            return {
                reportIssue: false,
                throttled: false
            };
        }
        const now = Date.now();
        this.pruneExpiredCooldowns(now);
        const expiresAt = this.issueCooldowns.get(identity.key);
        if (expiresAt !== undefined && now < expiresAt) {
            return {
                reportIssue: false,
                throttled: true
            };
        }
        if (this.issueCooldowns.size >= (/* inlined export .TOOL_ISSUE_MAX_FINGERPRINTS */128)) {
            const oldestKey = this.issueCooldowns.keys().next().value;
            if (oldestKey !== undefined) {
                this.issueCooldowns.delete(oldestKey);
            }
        }
        this.issueCooldowns.set(identity.key, now + TOOL_ISSUE_LIMIT_WINDOW_MS);
        return {
            reportIssue: true,
            throttled: false
        };
    }
    pruneExpiredCooldowns(now) {
        for (const [key, expiresAt] of this.issueCooldowns){
            if (now >= expiresAt) {
                this.issueCooldowns.delete(key);
            }
        }
    }
    constructor(){
        this.issueCooldowns = new Map();
    }
}
__decorate([
    inject(NATIVE_TOOLS_TELEMETRY_LOGS),
    optional_optional(),
    __metadata("design:type", typeof NativeToolsTelemetryLogs === "undefined" ? Object : NativeToolsTelemetryLogs)
], SocketNativeToolsTelemetry.prototype, "logs", void 0);
SocketNativeToolsTelemetry = __decorate([
    injectable()
], SocketNativeToolsTelemetry);

;

export { SocketNativeToolsTelemetry };
