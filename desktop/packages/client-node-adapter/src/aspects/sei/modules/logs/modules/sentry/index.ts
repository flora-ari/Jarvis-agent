import { LogsPushTarget } from '../base/logs-push-target/index';
import { toSentryIssueEvent } from './utils';
import { resolveSentryEnvironment } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { toSentryLogAttributes } from './utils';
import { serializeAttribute } from './modules/anonymous/utils';
import { createAnonymousLogEnvelopeSanitizer } from './modules/anonymous/utils';
import { resolveSentryLogMethod } from './utils';
import { ANONYMOUS_LOG_ID_ATTRIBUTE } from './modules/anonymous/consts';
import { LogsSentryClient } from './modules/client/index';
import * as external_node_crypto_ from 'node:crypto';
import { withIsolationScope as currentScopes_withIsolationScope, Scope, logger as exports_namespaceObject } from '@sentry/core';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class SentryLogsPushTarget extends LogsPushTarget {
    async push(entry) {
        // Initialization installs Node's async context strategy. Resolve it before entering the
        // isolation boundary; the SDK's pre-init fallback cannot replace the isolation scope.
        const client = this.client.resolve(entry.runtime_environment);
        if (entry.anonymous && entry.id === 'desktop_update_returned_to_source') {
            // Confirm the specific Issue envelope before the update reporter acknowledges delivery.
            // Its stable event ID makes replay after an interrupted receipt write idempotent.
            const issue = toSentryIssueEvent(entry);
            const eventId = (0,external_node_crypto_.createHash)('sha256').update(String(entry.payload?.restart_id)).update(String(entry.payload?.upload_status)).digest('hex').slice(0, 32);
            const { statusCode } = await client.sendEnvelope([
                {
                    event_id: eventId,
                    sent_at: new Date().toISOString()
                },
                [
                    [
                        {
                            type: 'event'
                        },
                        {
                            ...issue,
                            event_id: eventId,
                            release: entry.app_version,
                            environment: resolveSentryEnvironment(entry.runtime_environment),
                            tags: {
                                ...issue.tags,
                                region: this.client.region
                            }
                        }
                    ]
                ]
            ]);
            if (!statusCode || statusCode < 200 || statusCode >= 300) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'Sentry rejected the update report.');
            }
            return;
        }
        if (entry.sentryTimestamp !== undefined) {
            await this.deliverCohortLog(entry, entry.sentryTimestamp, client);
            return;
        }
        if (entry.anonymous) {
            // A restored isolation session would otherwise emit a separate identifying session
            // envelope before the error event. Do not mutate the application's active scope.
            await currentScopes_withIsolationScope(new Scope(), async ()=>await this.deliver(entry, client));
            return;
        }
        await this.deliver(entry, client);
    }
    async deliverCohortLog(entry, startedAt, client) {
        const attributes = {
            ...toSentryLogAttributes(entry),
            region: this.client.region,
            'sentry.release': entry.app_version,
            'sentry.environment': resolveSentryEnvironment(entry.runtime_environment)
        };
        // Use the attempt's original timestamp and confirm this envelope's HTTP result before
        // callers remove their durable receipt. SDK logger flush alone does not confirm delivery.
        const response = await client.sendEnvelope([
            {},
            [
                [
                    {
                        type: 'log',
                        item_count: 1,
                        content_type: 'application/vnd.sentry.items.log+json'
                    },
                    {
                        items: [
                            {
                                timestamp: startedAt / 1000,
                                trace_id: (0,external_node_crypto_.randomUUID)().replaceAll('-', ''),
                                level: 'info',
                                severity_number: 9,
                                body: entry.id,
                                attributes: Object.fromEntries(Object.entries(attributes).map(([key, value])=>[
                                        key,
                                        serializeAttribute(value)
                                    ]))
                            }
                        ]
                    }
                ]
            ]
        ]);
        const { statusCode } = response;
        if (statusCode === undefined || statusCode < 200 || statusCode >= 300) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'Sentry rejected the desktop funnel log.');
        }
    }
    async deliver(entry, client) {
        const scope = new Scope();
        const reportId = entry.anonymous ? (0,external_node_crypto_.randomUUID)().replaceAll('-', '') : undefined;
        const stopSanitizing = reportId === undefined ? undefined : client.on('beforeEnvelope', createAnonymousLogEnvelopeSanitizer(entry, reportId, this.client.region));
        let flushed = false;
        try {
            scope.setClient(client);
            if (entry.user_id && !entry.anonymous) {
                scope.setUser({
                    id: entry.user_id
                });
            }
            const log = exports_namespaceObject[resolveSentryLogMethod(entry.level)];
            log(entry.id, {
                ...toSentryLogAttributes(entry),
                ...reportId === undefined ? {} : {
                    [ANONYMOUS_LOG_ID_ATTRIBUTE]: reportId
                }
            }, {
                scope
            });
            if (entry.issue === true) {
                scope.captureEvent({
                    ...toSentryIssueEvent(entry),
                    ...reportId === undefined ? {} : {
                        event_id: reportId
                    }
                });
            }
            // This SDK buffer already includes the bounded transport retries. An earlier deadline
            // can reject the WEI call while an envelope is still in flight.
            flushed = await client.flush(this.client.flushTimeoutMs);
            if (!flushed) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'Sentry did not flush the log event.');
            }
        } finally{
            if (flushed) {
                stopSanitizing?.();
            }
        // A timed-out processor may still emit later. Keep its anonymity guard until delivery
        // finishes or this client is discarded, rather than leaking inherited context on retry.
        }
    }
    dispose() {
        this.client.dispose();
    }
    constructor(...args){
        super(...args), this.target = (/* inlined export .PushTarget.Sentry */"sentry");
    }
}
__decorate([
    inject(LogsSentryClient),
    __metadata("design:type", typeof LogsSentryClient === "undefined" ? Object : LogsSentryClient)
], SentryLogsPushTarget.prototype, "client", void 0);
SentryLogsPushTarget = __decorate([
    injectable()
], SentryLogsPushTarget);

;

export { SentryLogsPushTarget };
