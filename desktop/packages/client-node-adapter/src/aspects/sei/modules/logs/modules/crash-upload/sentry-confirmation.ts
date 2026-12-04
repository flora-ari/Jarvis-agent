import { LogsSentryClient } from '../sentry/modules/client/index';
import { toSentryLogAttributes } from '../sentry/utils';
import { ANONYMOUS_LOG_ID_ATTRIBUTE } from '../sentry/modules/anonymous/consts';





/** A flush drains SDK work, including rejected requests. Require this exact log's HTTP receipt. */ const createCrashUploadLogReceipt = (container, entry)=>{
    const client = container.get(LogsSentryClient).resolve(entry.runtime_environment);
    const transport = client.getTransport();
    if (!entry.anonymous || !transport) {
        return {
            confirmed: Promise.resolve(false),
            dispose: ()=>{}
        };
    }
    const attributes = Object.entries(toSentryLogAttributes(entry));
    let reportId;
    let resolveReceipt;
    const confirmed = new Promise((resolve)=>{
        resolveReceipt = resolve;
    });
    // This observer is registered before push() installs its anonymous sanitizer. It discovers
    // the private per-report marker; transport sees only the sanitized trace_id afterwards.
    const stopObserving = client.on('beforeEnvelope', (envelope)=>{
        for (const item of envelope[1]){
            if (item[0].type !== 'log') {
                continue;
            }
            for (const log of item[1].items){
                const marker = log.attributes?.[ANONYMOUS_LOG_ID_ATTRIBUTE]?.value;
                if (reportId === undefined && log.body === entry.id && typeof marker === 'string' && marker.length === 32 && /^[0-9a-f]{32}$/u.test(marker) && attributes.every(([key, value])=>log.attributes?.[key]?.value === value)) {
                    reportId = marker;
                }
            }
        }
    });
    const originalSend = transport.send;
    const includesReport = (envelope)=>reportId !== undefined && envelope[1].some((item)=>item[0].type === 'log' && item[1].items.some((log)=>log.body === entry.id && log.trace_id === reportId));
    const send = async (envelope)=>{
        const matching = includesReport(envelope);
        try {
            const response = await originalSend.call(transport, envelope);
            if (matching) {
                const status = response.statusCode;
                resolveReceipt(typeof status === 'number' && status >= 200 && status < 300);
            }
            return response;
        } catch (error) {
            if (matching) {
                resolveReceipt(false);
            }
            throw error;
        }
    };
    // Every crash reporter owns a fresh container/client. Ordinary Logs clients are untouched.
    transport.send = send;
    return {
        confirmed,
        dispose: ()=>{
            stopObserving();
            if (transport.send === send) {
                transport.send = originalSend;
            }
            resolveReceipt(false);
        }
    };
};

;

export { createCrashUploadLogReceipt };
