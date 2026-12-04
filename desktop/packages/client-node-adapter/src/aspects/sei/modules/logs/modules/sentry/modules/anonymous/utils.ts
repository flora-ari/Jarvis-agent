import { toSentryLogAttributes } from '../../utils';
import { toSentryIssueEvent } from '../../utils';
import { resolveSentryEnvironment } from '../../utils';
import { ANONYMOUS_LOG_ID_ATTRIBUTE } from './consts';




const serializeAttribute = (value)=>{
    if (typeof value === 'number') {
        return {
            type: 'double',
            value
        };
    }
    if (typeof value === 'boolean') {
        return {
            type: 'boolean',
            value
        };
    }
    return {
        type: 'string',
        value
    };
};
/** Project the original anonymous entry after the SDK has merged global/isolation scopes. */ const createAnonymousLogEnvelopeSanitizer = (entry, reportId, region)=>{
    const attributes = {
        ...toSentryLogAttributes(entry),
        region
    };
    return (envelope)=>{
        const items = envelope[1];
        for (const item of items){
            if (item[0].type === 'event') {
                const event = item[1];
                if (event.event_id !== reportId) {
                    continue;
                }
                const issue = toSentryIssueEvent(entry);
                item[1] = {
                    ...issue,
                    tags: {
                        ...issue.tags,
                        region
                    },
                    event_id: event.event_id,
                    environment: resolveSentryEnvironment(entry.runtime_environment),
                    release: entry.app_version
                };
                const headers = envelope[0];
                envelope[0] = {
                    event_id: headers.event_id,
                    sent_at: headers.sent_at,
                    ...headers.dsn === undefined ? {} : {
                        dsn: headers.dsn
                    }
                };
                // Global scope attachments and profiles may identify a previously restored account.
                items.splice(0, items.length, item);
                return;
            }
            if (item[0].type !== 'log') {
                continue;
            }
            const container = item[1];
            container.items = container.items.map((log)=>{
                if (log.attributes?.[ANONYMOUS_LOG_ID_ATTRIBUTE]?.value !== reportId) {
                    return log;
                }
                delete envelope[0].trace;
                return {
                    timestamp: entry.time / 1000,
                    // Logs require a trace ID. Use this report's random ID, never an inherited trace.
                    trace_id: reportId,
                    level: log.level,
                    body: entry.id,
                    severity_number: log.severity_number,
                    attributes: {
                        ...Object.fromEntries(Object.entries(attributes).map(([key, value])=>[
                                key,
                                serializeAttribute(value)
                            ])),
                        'sentry.release': serializeAttribute(entry.app_version),
                        'sentry.environment': serializeAttribute(resolveSentryEnvironment(entry.runtime_environment)),
                        ...Object.fromEntries([
                            'sentry.sdk.name',
                            'sentry.sdk.version'
                        ].flatMap((key)=>{
                            const value = log.attributes?.[key];
                            return value === undefined ? [] : [
                                [
                                    key,
                                    value
                                ]
                            ];
                        }))
                    }
                };
            });
        }
    };
};

;

export { serializeAttribute, createAnonymousLogEnvelopeSanitizer };
