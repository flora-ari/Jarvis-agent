import { base_InterfaceErrorCode } from '../../../../../../../../packages/platform-interface/contract/base';
import { TRACEPARENT_PATTERN } from './consts';
import { REQUEST_ID_PATTERN } from './consts';




const preparationCodes = new Set(Object.values(base_InterfaceErrorCode));
const preparationErrorCode = (error)=>{
    try {
        if (error !== null && typeof error === 'object') {
            const code = Object.getOwnPropertyDescriptor(error, 'code')?.value;
            if (typeof code === 'string' && preparationCodes.has(code)) {
                return code;
            }
        }
    } catch  {
    // A diagnostic must not evaluate an arbitrary error getter or proxy.
    }
    return 'UNKNOWN';
};
const readCorrelationHeaders = (headers)=>{
    const values = new Map(Object.entries(headers).map(([key, value])=>[
            key.toLowerCase(),
            value
        ]));
    const requestId = values.get('x-request-id');
    const traceparent = values.get('traceparent');
    const match = traceparent?.match(TRACEPARENT_PATTERN);
    const validTrace = match && match[1] !== '0'.repeat(32) && match[2] !== '0'.repeat(16);
    return {
        ...requestId && REQUEST_ID_PATTERN.test(requestId) ? {
            client_request_id: requestId
        } : {},
        ...validTrace ? {
            client_traceparent: match[0],
            client_trace_id: match[1]
        } : {}
    };
};
/** Chromium's fixed error token is safe; never forward its surrounding message. */ const classifyNetworkError = (error)=>{
    const match = /^(?:net::)?(ERR_[A-Z0-9_]{1,64})$/.exec(error);
    const code = match?.[1] ?? 'UNKNOWN';
    let kind = 'other';
    if (code === 'ERR_ABORTED') {
        kind = 'abort';
    } else if (/PROXY|TUNNEL|SOCKS/.test(code)) {
        kind = 'proxy';
    } else if (/CERT_|SSL_|TLS_/.test(code)) {
        kind = 'tls';
    } else if (/NAME_|DNS_/.test(code)) {
        kind = 'dns';
    } else if (code === 'ERR_CONNECTION_RESET') {
        kind = 'reset';
    } else if (/TIMED_OUT/.test(code)) {
        kind = 'timeout';
    } else if (/INTERNET_DISCONNECTED|NETWORK_CHANGED|CONNECTION_/.test(code)) {
        kind = 'connection';
    }
    return {
        network_error_code: code,
        network_error_kind: kind
    };
};
/** An enum, never the potentially user-specific path or query. */ const apiOperation = (url)=>{
    if (new URL(url).pathname === '/v1/conversations/messages') {
        return 'conversation_history';
    }
    return 'api_other';
};

;

export { preparationCodes, preparationErrorCode, readCorrelationHeaders, classifyNetworkError, apiOperation };
