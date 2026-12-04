import { combineAbortSignals } from '../abort-signal';



const RETRY_DELAYS_MS = [
    500,
    1000,
    2000,
    4000,
    8000
];
const MAX_RETRY_AFTER_MS = 30000;
const telemetry_delivery_ERROR_CODES = {
    EAI_AGAIN: 'dns',
    ENODATA: 'dns',
    ENOTFOUND: 'dns',
    ERR_NAME_NOT_RESOLVED: 'dns',
    ERR_NAME_RESOLUTION_FAILED: 'dns',
    ERR_DNS_TIMED_OUT: 'dns',
    ERR_DNS_SERVER_FAILED: 'dns',
    CERT_HAS_EXPIRED: 'tls',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'tls',
    SELF_SIGNED_CERT_IN_CHAIN: 'tls',
    UNABLE_TO_GET_ISSUER_CERT: 'tls',
    UNABLE_TO_GET_ISSUER_CERT_LOCALLY: 'tls',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'tls',
    ERR_TLS_CERT_ALTNAME_INVALID: 'tls',
    ERR_SSL_PROTOCOL_ERROR: 'tls',
    ERR_SSL_VERSION_OR_CIPHER_MISMATCH: 'tls',
    ERR_CERT_AUTHORITY_INVALID: 'tls',
    ERR_CERT_COMMON_NAME_INVALID: 'tls',
    ERR_CERT_DATE_INVALID: 'tls',
    ERR_CERT_REVOKED: 'tls',
    ECONNREFUSED: 'connection_refused',
    ERR_CONNECTION_REFUSED: 'connection_refused',
    ECONNRESET: 'connection_reset',
    EPIPE: 'connection_reset',
    UND_ERR_SOCKET: 'connection_reset',
    ERR_CONNECTION_CLOSED: 'connection_reset',
    ERR_CONNECTION_RESET: 'connection_reset',
    ERR_EMPTY_RESPONSE: 'connection_reset',
    ENETDOWN: 'offline',
    ERR_INTERNET_DISCONNECTED: 'offline',
    ENETUNREACH: 'connection_unreachable',
    EHOSTUNREACH: 'connection_unreachable',
    ERR_ADDRESS_UNREACHABLE: 'connection_unreachable',
    ERR_NETWORK_CHANGED: 'connection_unreachable',
    ERR_HTTP_TUNNEL: 'proxy',
    ERR_PROXY_CONNECTION_FAILED: 'proxy',
    ERR_TUNNEL_CONNECTION_FAILED: 'proxy',
    ERR_NO_SUPPORTED_PROXIES: 'proxy',
    ERR_MANDATORY_PROXY_CONFIGURATION_FAILED: 'proxy',
    ERR_BLOCKED_BY_CLIENT: 'browser_blocked',
    ERR_BLOCKED_BY_RESPONSE: 'browser_blocked',
    ERR_BLOCKED_BY_CSP: 'browser_blocked',
    ETIMEDOUT: 'timeout',
    ESOCKETTIMEDOUT: 'timeout',
    UND_ERR_CONNECT_TIMEOUT: 'timeout',
    UND_ERR_HEADERS_TIMEOUT: 'timeout',
    UND_ERR_BODY_TIMEOUT: 'timeout',
    ERR_TIMED_OUT: 'timeout',
    ERR_CONNECTION_TIMED_OUT: 'timeout',
    ABORT_ERR: 'cancelled',
    ERR_ABORTED: 'cancelled',
    ERR_INVALID_ARG_TYPE: 'request_configuration',
    ERR_INVALID_CHAR: 'request_configuration',
    ERR_INVALID_URL: 'request_configuration',
    ERR_INVALID_PROTOCOL: 'request_configuration',
    ERR_HTTP_INVALID_HEADER_VALUE: 'request_configuration',
    ERR_INVALID_HTTP_TOKEN: 'request_configuration',
    ERR_HTTP_CONTENT_LENGTH_MISMATCH: 'request_configuration',
    UND_ERR_INVALID_ARG: 'request_configuration',
    UND_ERR_REQ_CONTENT_LENGTH_MISMATCH: 'request_configuration'
};
const KNOWN_ERROR_NAMES = new Set([
    'AbortError',
    'AggregateError',
    'Error',
    'NetworkError',
    'RangeError',
    'ReferenceError',
    'SecurityError',
    'SyntaxError',
    'TimeoutError',
    'TypeError'
]);
const KNOWN_SYSCALLS = new Set([
    'connect',
    'getaddrinfo',
    'lookup',
    'read',
    'write'
]);
const RETRYABLE_CATEGORIES = new Set([
    'offline',
    'dns',
    'connection_refused',
    'connection_reset',
    'connection_unreachable',
    'proxy',
    'network_unknown',
    'timeout'
]);
const getErrorProperty = (error, key)=>{
    try {
        return typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined;
    } catch  {
        return undefined;
    }
};
const isKnownCode = (code)=>typeof code === 'string' && Object.prototype.hasOwnProperty.call(telemetry_delivery_ERROR_CODES, code);
const getErrorEvidence = (error)=>{
    const pending = [
        error
    ];
    const codes = new Set();
    let syscall;
    for(let index = 0; index < Math.min(pending.length, 8); index += 1){
        const item = pending[index];
        const code = getErrorProperty(item, 'code');
        const message = getErrorProperty(item, 'message');
        const operation = getErrorProperty(item, 'syscall');
        // Electron net.fetch sometimes exposes Chromium's code only in the error message.
        const chromiumCode = typeof message === 'string' ? /^net::(ERR_[A-Z_]+)$/.exec(message)?.[1] : undefined;
        if (syscall === undefined && typeof operation === 'string' && KNOWN_SYSCALLS.has(operation)) {
            syscall = operation;
        }
        if (isKnownCode(code)) {
            codes.add(code);
        }
        if (isKnownCode(chromiumCode)) {
            codes.add(chromiumCode);
        }
        const cause = getErrorProperty(item, 'cause');
        const errors = getErrorProperty(item, 'errors');
        if (cause !== undefined) {
            pending.push(cause);
        }
        if (Array.isArray(errors)) {
            for(let child = 0; child < 4; child += 1){
                pending.push(getErrorProperty(errors, String(child)));
            }
        }
    }
    return {
        errorCodes: [
            ...codes
        ],
        syscall
    };
};
const classifyError = (error, runtime, online, timedOut, responseHandling)=>{
    const name = getErrorProperty(error, 'name');
    const { errorCodes, syscall } = getErrorEvidence(error);
    const knownCategory = errorCodes[0] ? telemetry_delivery_ERROR_CODES[errorCodes[0]] : undefined;
    let category = 'code_error';
    if (responseHandling) {
        category = 'code_error';
    } else if (timedOut || name === 'TimeoutError') {
        category = 'timeout';
    } else if (knownCategory) {
        category = knownCategory;
    } else if (name === 'AbortError') {
        category = 'cancelled';
    } else if (runtime === 'browser' && (name === 'TypeError' || name === 'NetworkError')) {
        // The Fetch standard deliberately hides whether a browser rejection came from CORS,
        // DNS, TLS, or another layer. An offline signal is the only stronger evidence here.
        category = online === false ? 'offline' : 'network_unknown';
    }
    return {
        category,
        errorName: typeof name === 'string' && KNOWN_ERROR_NAMES.has(name) ? name : 'UnknownError',
        ...errorCodes.length > 0 ? {
            errorCodes
        } : {},
        ...syscall ? {
            syscall
        } : {}
    };
};
const classifyStatus = (status)=>{
    if (status === 0) {
        return 'network_unknown';
    }
    if (status === 401 || status === 403) {
        return 'http_auth';
    }
    if (status === 429) {
        return 'http_rate_limit';
    }
    if (status >= 500) {
        return 'http_server';
    }
    if (status >= 400) {
        return 'http_client';
    }
    return 'http_redirect';
};
const retryableStatus = (status)=>status === 0 || status === 408 || status === 429 || status >= 500 && status <= 599;
const readRetryAfter = (value)=>{
    if (!value || value.length > 64) {
        return undefined;
    }
    const trimmed = value.trim();
    const delay = /^\d+$/.test(trimmed) ? Number(trimmed) * 1000 : Date.parse(trimmed) - Date.now();
    if (!Number.isFinite(delay)) {
        return undefined;
    }
    return Math.max(0, Math.min(delay, Number.MAX_SAFE_INTEGER));
};
const telemetry_delivery_cancellationError = (signal)=>signal.reason ?? new DOMException('Telemetry delivery cancelled', 'AbortError');
const waitForRetry = (delay, signal)=>new Promise((resolve, reject)=>{
        if (signal?.aborted) {
            reject(telemetry_delivery_cancellationError(signal));
            return;
        }
        const cancel = ()=>{
            clearTimeout(timer);
            if (signal) {
                reject(telemetry_delivery_cancellationError(signal));
            }
        };
        const timer = setTimeout(()=>{
            signal?.removeEventListener('abort', cancel);
            resolve();
        }, delay);
        signal?.addEventListener('abort', cancel, {
            once: true
        });
    });
const readOnline = (getOnline)=>{
    try {
        return getOnline?.();
    } catch  {
        return undefined;
    }
};
class TelemetryDelivery {
    static{
        this.defaultTimeoutMs = 10000;
    }
    /** Upper bound for an SDK's wait around one delivery, before its own processing time. */ static budgetMs(timeoutMs = TelemetryDelivery.defaultTimeoutMs) {
        return (RETRY_DELAYS_MS.length + 1) * timeoutMs + RETRY_DELAYS_MS.length * MAX_RETRY_AFTER_MS;
    }
    constructor(runtime){
        this.runtime = runtime;
    }
    /** Retry the same serialized delivery. Preserve the terminal response or error for its SDK. */ async send(options) {
        const startedAt = performance.now();
        const timeoutMs = options.timeoutMs ?? TelemetryDelivery.defaultTimeoutMs;
        const attempts = [];
        for(let attempt = 0;; attempt += 1){
            if (options.signal?.aborted) {
                throw telemetry_delivery_cancellationError(options.signal);
            }
            const online = readOnline(options.online);
            const attemptStartedAt = performance.now();
            const result = await this.sendAttempt(options, timeoutMs);
            const status = result.sent ? result.response.status : undefined;
            if (result.sent && !result.response.sdkSuppressed && (status === undefined || status >= 200 && status < 300)) {
                return result.value;
            }
            if (options.signal?.aborted) {
                throw telemetry_delivery_cancellationError(options.signal);
            }
            const sdkSuppressed = result.sent && result.response.sdkSuppressed === true;
            const evidence = result.sent ? {
                category: classifyStatus(status ?? 0),
                status
            } : classifyError(result.error, this.runtime, online, result.timedOut, result.responseHandling);
            const retryable = result.sent ? !sdkSuppressed && retryableStatus(status ?? 0) : RETRYABLE_CATEGORIES.has(evidence.category);
            const backoff = RETRY_DELAYS_MS[attempt];
            const retryAfterMs = result.sent ? readRetryAfter(result.response.retryAfter) : undefined;
            const canWait = retryAfterMs === undefined || retryAfterMs <= MAX_RETRY_AFTER_MS;
            const nextDelayMs = retryable && backoff !== undefined && canWait ? Math.max(backoff, retryAfterMs ?? 0) : undefined;
            attempts.push({
                attempt: attempt + 1,
                offsetMs: Math.round(attemptStartedAt - startedAt),
                durationMs: Math.round(performance.now() - attemptStartedAt),
                phase: result.sent ? 'response' : result.responseHandling ? 'response_handling' : 'send',
                ...evidence,
                ...sdkSuppressed ? {
                    sdkSuppressed
                } : {},
                ...online === undefined ? {} : {
                    online
                },
                ...retryAfterMs === undefined ? {} : {
                    retryAfterMs
                },
                ...nextDelayMs === undefined ? {} : {
                    nextDelayMs
                }
            });
            if (nextDelayMs !== undefined) {
                if (result.sent) {
                    try {
                        await options.releaseResponse?.(result.value);
                    } catch  {
                    // Discarding a failed response must not prevent another delivery attempt.
                    }
                }
                await waitForRetry(nextDelayMs, options.signal);
                continue;
            }
            let termination = 'permanent_failure';
            if (sdkSuppressed) {
                termination = 'sdk_suppressed';
            } else if (retryable) {
                termination = backoff === undefined ? 'retries_exhausted' : 'retry_after_exceeds_limit';
            }
            try {
                options.onFailure?.({
                    schemaVersion: 1,
                    runtime: this.runtime,
                    termination,
                    durationMs: Math.round(performance.now() - startedAt),
                    maxRetries: RETRY_DELAYS_MS.length,
                    timeoutMs,
                    attempts
                });
            } catch  {
            // Diagnostic collection must not change the SDK's result.
            }
            if (result.sent) {
                return result.value;
            }
            throw result.error;
        }
    }
    async sendAttempt(options, timeoutMs) {
        const timeout = new AbortController();
        const signals = combineAbortSignals(options.signal ? [
            options.signal,
            timeout.signal
        ] : [
            timeout.signal
        ]);
        const timer = setTimeout(()=>{
            timeout.abort(new DOMException('Telemetry request timed out', 'TimeoutError'));
        }, timeoutMs);
        let responseHandling = false;
        try {
            const value = await options.send(signals.signal);
            responseHandling = true;
            return {
                sent: true,
                value,
                response: options.getResponse?.(value) ?? {}
            };
        } catch (error) {
            return {
                sent: false,
                error,
                timedOut: timeout.signal.aborted,
                responseHandling
            };
        } finally{
            clearTimeout(timer);
            signals.dispose();
        }
    }
}

;

export { RETRY_DELAYS_MS, MAX_RETRY_AFTER_MS, telemetry_delivery_ERROR_CODES, KNOWN_ERROR_NAMES, KNOWN_SYSCALLS, RETRYABLE_CATEGORIES, getErrorProperty, isKnownCode, getErrorEvidence, classifyError, classifyStatus, retryableStatus, readRetryAfter, telemetry_delivery_cancellationError, waitForRetry, readOnline, TelemetryDelivery };
