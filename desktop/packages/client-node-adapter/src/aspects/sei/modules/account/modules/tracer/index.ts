import { startupErrorDiagnostic } from '../../../logs/modules/startup-failure/diagnostics';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class AccountTracer {
    connect(writer, metricsWriter) {
        this.writer = writer;
        this.metricsWriter = metricsWriter;
    }
    pushAuthSuccess({ via }) {
        this.push('auth_success', {
            via
        });
    }
    pushAuthFailed({ code, error, expired, logout, status, terminal, via }) {
        this.push('auth_failed', {
            code,
            ...expired === undefined ? {} : {
                expired
            },
            logout,
            ...status === undefined ? {} : {
                status
            },
            ...terminal === undefined ? {} : {
                terminal
            },
            ...error === undefined ? {} : {
                error: startupErrorDiagnostic(error)
            },
            via
        });
        if (logout) {
            this.deliverMetrics({
                metrics: [
                    {
                        name: 'auth.logout.forced',
                        type: 'counter',
                        value: 1
                    }
                ],
                attributes: {
                    via,
                    code,
                    ...status === undefined ? {} : {
                        status
                    }
                }
            });
        }
    }
    pushSessionReset({ cause, code, issue, status }) {
        this.push('session_reset', {
            cause,
            ...code === undefined ? {} : {
                code
            },
            ...status === undefined ? {} : {
                status
            }
        }, issue);
    }
    pushSessionRestoreFailed({ restore_stage, code }) {
        // The startup owner reports the Issue. This log only supplies its failed
        // operation and known code, without copying the original error or identity.
        this.push('session_restore_failed', {
            restore_stage,
            code
        });
    }
    push(event, params, issue) {
        const writer = this.writer;
        if (!writer) {
            return;
        }
        this.deliver(writer, {
            id: `account_${event}`,
            ...issue === true ? {
                issue: true
            } : {},
            payload: params,
            ...this.route(event, params)
        });
    }
    async deliver(writer, params) {
        try {
            await writer(params);
        } catch  {
        // Tracing must never change account behavior.
        }
    }
    async deliverMetrics(params) {
        try {
            await this.metricsWriter?.(params);
        } catch  {
        // Metrics must never change account behavior or retry an uncertain delivery.
        }
    }
    route(event, params) {
        if (event === 'auth_success') {
            return {
                level: base_LogLevel.Info,
                target: (/* inlined export .PushTarget.File */"file")
            };
        }
        if (event === 'auth_failed' && params['logout'] !== true) {
            return {
                level: base_LogLevel.Warning,
                target: (/* inlined export .PushTarget.File */"file")
            };
        }
        return {
            level: base_LogLevel.Error,
            target: (/* inlined export .PushTarget.Sentry */"sentry")
        };
    }
}
AccountTracer = __decorate([
    injectable()
], AccountTracer);

;

export { AccountTracer };
