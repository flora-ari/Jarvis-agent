import { apiOperation } from './utils';
import { readCorrelationHeaders } from './utils';
import { preparationErrorCode } from './utils';
import { classifyNetworkError } from './utils';
import { hasExactHttpsOrigin } from '../../utils';
import { NETWORK_REQUEST_MAX_AGE_MS } from './consts';
import { base_LogLevel } from '../../../../../../../../packages/platform-interface/contract/base';
import { ClientNodeAdapter } from '../../../../../../../../packages/client-node-adapter/src/adapter/index';
import { ShellAccountRequestHeaders } from '../account/index';
import { ShellAccountWindows } from '../../../account-windows/index';
import { ShellWebContext } from '../../../web-context/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class ShellApiNetworkDiagnostics {
    install() {
        if (this.disposed || this.timer) {
            return;
        }
        external_electron_.powerMonitor.on('suspend', this.handleSuspend);
        external_electron_.powerMonitor.on('resume', this.handleResume);
        this.timer = setInterval(()=>this.sweep(), (/* inlined export .NETWORK_REQUEST_SWEEP_MS */60000));
        this.timer.unref();
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        clearInterval(this.timer);
        this.timer = undefined;
        external_electron_.powerMonitor.removeListener('suspend', this.handleSuspend);
        external_electron_.powerMonitor.removeListener('resume', this.handleResume);
        this.requests.clear();
    }
    begin(browserSession, details) {
        // Redirect hops reuse Chromium's request ID; discard the previous hop even
        // when the new destination is outside our trust boundary.
        this.complete(browserSession, details.id);
        try {
            if (this.disposed || !this.account.isTrustedApiRequest(browserSession, details)) {
                return;
            }
            const now = Date.now();
            const requests = this.requests.get(browserSession) ?? new Map();
            if (requests.size >= (/* inlined export .NETWORK_REQUEST_LIMIT */512)) {
                const oldest = requests.keys().next().value;
                if (oldest !== undefined) {
                    requests.delete(oldest);
                }
            }
            requests.set(details.id, {
                // Keep only the origin and sender evidence needed to revalidate trust.
                // In particular, do not retain the original headers, credentials or query.
                details: {
                    ...details,
                    url: new URL(details.url).origin,
                    referrer: details.referrer ? new URL(details.referrer).origin : '',
                    requestHeaders: {}
                },
                contextKey: this.contextKey(),
                accountRevision: this.accountWindows.revision,
                operation: apiOperation(details.url),
                startedAt: now,
                monotonicStart: performance.now(),
                suspendCount: this.suspendCount,
                resumeCount: this.resumeCount,
                suspendedAtStart: this.suspended,
                suspendedWallAtStart: this.suspendedWallTotal(now),
                headersSent: false,
                preparationCancelled: false,
                correlation: readCorrelationHeaders(details.requestHeaders)
            });
            this.requests.set(browserSession, requests);
        } catch  {
        // Observation must never cancel or alter a product request.
        }
    }
    sent(browserSession, details) {
        const request = this.requests.get(browserSession)?.get(details.id);
        if (!request || !this.isCurrent(browserSession, request, details.url)) {
            this.complete(browserSession, details.id);
            return;
        }
        request.headersSent = true;
        request.correlation = readCorrelationHeaders(details.requestHeaders);
    }
    received(browserSession, id, statusCode) {
        const request = this.requests.get(browserSession)?.get(id);
        if (request) {
            request.statusCode = statusCode;
        }
    }
    preparationCancelled(browserSession, id, error) {
        const request = this.requests.get(browserSession)?.get(id);
        if (request) {
            request.preparationCancelled = true;
            request.preparationErrorCode = preparationErrorCode(error);
        }
    }
    complete(browserSession, id) {
        const requests = this.requests.get(browserSession);
        requests?.delete(id);
        if (requests?.size === 0) {
            this.requests.delete(browserSession);
        }
    }
    failed(browserSession, details) {
        const request = this.requests.get(browserSession)?.get(details.id);
        this.complete(browserSession, details.id);
        if (!request || !this.isCurrent(browserSession, request, details.url)) {
            return;
        }
        const now = Date.now();
        const wallMs = now - request.startedAt;
        const monotonicMs = Math.max(0, Math.round(performance.now() - request.monotonicStart));
        const error = classifyNetworkError(details.error);
        const expectedCancellation = request.preparationCancelled || error.network_error_kind === 'abort';
        this.record({
            ...error,
            network_error_kind: request.preparationCancelled ? 'local_cancellation' : error.network_error_kind,
            ...request.correlation,
            operation: request.operation,
            method: [
                'GET',
                'POST',
                'PUT',
                'PATCH',
                'DELETE',
                'HEAD'
            ].includes(request.details.method) ? request.details.method : 'other',
            request_started_at: new Date(request.startedAt).toISOString(),
            request_failed_at: new Date(now).toISOString(),
            timing_start_phase: 'before_send_headers',
            wall_duration_ms: wallMs,
            duration_ms: monotonicMs,
            clock_drift_ms: wallMs - monotonicMs,
            headers_sent_observed: request.headersSent,
            correlation_source: request.headersSent ? 'sent_headers' : 'prepared_headers',
            preparation_cancelled: request.preparationCancelled,
            ...request.preparationErrorCode ? {
                preparation_error_code: request.preparationErrorCode
            } : {},
            failure_phase: request.preparationCancelled ? 'request_preparation' : 'network',
            ...request.statusCode !== undefined ? {
                http_status: request.statusCode
            } : {},
            suspend_count: this.suspendCount - request.suspendCount,
            resume_count: this.resumeCount - request.resumeCount,
            suspended_at_start: request.suspendedAtStart,
            suspended_at_failure: this.suspended,
            suspended_wall_ms: Math.max(0, this.suspendedWallTotal(now) - request.suspendedWallAtStart),
            ...this.suspendCount > request.suspendCount ? {
                last_suspend_at: new Date(this.lastSuspendAt).toISOString()
            } : {},
            ...this.resumeCount > request.resumeCount ? {
                last_resume_at: new Date(this.lastResumeAt).toISOString()
            } : {}
        }, expectedCancellation);
    }
    contextKey() {
        const { apiOrigin, webOrigin, environment, trafficLane } = this.context.current;
        return JSON.stringify([
            apiOrigin,
            webOrigin,
            environment,
            trafficLane
        ]);
    }
    isCurrent(browserSession, request, url) {
        try {
            return !this.disposed && request.accountRevision === this.accountWindows.revision && request.contextKey === this.contextKey() && hasExactHttpsOrigin(url, this.context.current.apiOrigin) && this.account.isTrustedApiRequest(browserSession, request.details);
        } catch  {
            return false;
        }
    }
    sweep() {
        const now = Date.now();
        for (const [browserSession, requests] of this.requests){
            for (const [id, request] of requests){
                const suspendedMs = Math.max(0, this.suspendedWallTotal(now) - request.suspendedWallAtStart);
                const activeAgeMs = now - request.startedAt - suspendedMs;
                if (activeAgeMs >= NETWORK_REQUEST_MAX_AGE_MS || !this.isCurrent(browserSession, request, request.details.url)) {
                    this.complete(browserSession, id);
                }
            }
        }
    }
    suspendedWallTotal(now) {
        return this.suspendedWallMs + (this.suspended ? Math.max(0, now - this.lastSuspendAt) : 0);
    }
    async record(payload, expectedCancellation) {
        try {
            await this.adapter.sei.logs.push({
                id: 'desktop_api_network_failed',
                issue: false,
                level: expectedCancellation ? base_LogLevel.Info : base_LogLevel.Warning,
                target: expectedCancellation ? (/* inlined export .PushTarget.File */"file") : [
                    (/* inlined export .PushTarget.File */"file"),
                    (/* inlined export .PushTarget.Sentry */"sentry")
                ],
                payload
            });
        } catch  {
        // Diagnostics cannot interfere with Chromium request delivery.
        }
    }
    constructor(){
        this.requests = new Map();
        this.disposed = false;
        this.suspended = false;
        this.suspendCount = 0;
        this.resumeCount = 0;
        this.lastSuspendAt = 0;
        this.lastResumeAt = 0;
        this.suspendedWallMs = 0;
        this.handleSuspend = ()=>{
            if (this.suspended) {
                return;
            }
            this.suspended = true;
            this.suspendCount += 1;
            this.lastSuspendAt = Date.now();
        };
        this.handleResume = ()=>{
            const now = Date.now();
            this.suspendedWallMs = this.suspendedWallTotal(now);
            this.suspended = false;
            this.resumeCount += 1;
            this.lastResumeAt = now;
        };
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], ShellApiNetworkDiagnostics.prototype, "adapter", void 0);
__decorate([
    inject(ShellAccountRequestHeaders),
    __metadata("design:type", typeof ShellAccountRequestHeaders === "undefined" ? Object : ShellAccountRequestHeaders)
], ShellApiNetworkDiagnostics.prototype, "account", void 0);
__decorate([
    inject(ShellAccountWindows),
    __metadata("design:type", typeof ShellAccountWindows === "undefined" ? Object : ShellAccountWindows)
], ShellApiNetworkDiagnostics.prototype, "accountWindows", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellApiNetworkDiagnostics.prototype, "context", void 0);
ShellApiNetworkDiagnostics = __decorate([
    injectable()
], ShellApiNetworkDiagnostics);

;

export { ShellApiNetworkDiagnostics };
