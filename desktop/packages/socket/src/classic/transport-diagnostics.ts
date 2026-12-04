
const TRANSPORT_CODES = new Set([
    'ECONNRESET',
    'ECONNREFUSED',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ETIMEDOUT',
    'ENETUNREACH',
    'EHOSTUNREACH',
    'EPIPE',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_BODY_TIMEOUT',
    'UND_ERR_SOCKET',
    'CERT_HAS_EXPIRED',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'ERR_TLS_CERT_ALTNAME_INVALID',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
]);
const STOP_REASONS = new Set([
    'open',
    'error',
    'close',
    'timeout',
    'constructor_error'
]);
const transport_diagnostics_SYSCALLS = new Set([
    'getaddrinfo',
    'connect',
    'read',
    'write'
]);
const REQUEST_ID = /^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/iu;
const RAY_ID = /^[a-f0-9]{16,32}-[A-Z]{3}$/u;
const ownDiagnosticValue = (value, key)=>{
    if (typeof value !== 'object' || value === null) {
        return undefined;
    }
    try {
        return Object.getOwnPropertyDescriptor(value, key)?.value;
    } catch  {
        return undefined;
    }
};
const safeServerReference = (value, kind)=>typeof value === 'string' && (kind === 'request' ? REQUEST_ID : RAY_ID).test(value) ? value : undefined;
const responseReferences = (response)=>{
    const result = {};
    try {
        const request = safeServerReference(response?.headers?.get('x-request-id'), 'request');
        const ray = safeServerReference(response?.headers?.get('cf-ray'), 'ray');
        if (request) {
            result.requestId = request;
        }
        if (ray) {
            result.rayId = ray;
        }
    } catch  {
    // Optional server references cannot replace the HTTP operation's original result.
    }
    return result;
};
/** Sanitizes host metadata without invoking accessors, copying URLs, headers or error text. */ const transportDiagnostics = (value)=>{
    const result = {
        transportSource: 'unavailable'
    };
    if (ownDiagnosticValue(value, 'source') !== 'node-undici') {
        return result;
    }
    result.transportSource = 'node-undici';
    result.transportRequestObserved = ownDiagnosticValue(value, 'requestObserved') === true;
    const status = ownDiagnosticValue(value, 'responseStatus');
    if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) {
        result.transportResponseStatus = status;
    }
    for (const [input, output, allowed] of [
        [
            'errorCode',
            'transportErrorCode',
            TRANSPORT_CODES
        ],
        [
            'errorSyscall',
            'transportErrorSyscall',
            transport_diagnostics_SYSCALLS
        ],
        [
            'stopReason',
            'transportProbeStopReason',
            STOP_REASONS
        ]
    ]){
        const field = ownDiagnosticValue(value, input);
        if (typeof field === 'string' && allowed.has(field)) {
            result[output] = field;
        }
    }
    const elapsed = ownDiagnosticValue(value, 'elapsedMs');
    const errno = ownDiagnosticValue(value, 'errorErrno');
    if (typeof elapsed === 'number' && Number.isSafeInteger(elapsed) && elapsed >= 0) {
        result.transportElapsedMs = elapsed;
    }
    if (typeof errno === 'number' && Number.isInteger(errno) && errno >= -2147483648 && errno <= 2147483647) {
        result.transportErrorErrno = errno;
    }
    for (const [input, output, kind] of [
        [
            'requestId',
            'transportRequestId',
            'request'
        ],
        [
            'rayId',
            'transportRayId',
            'ray'
        ]
    ]){
        const field = safeServerReference(ownDiagnosticValue(value, input), kind);
        if (field) {
            result[output] = field;
        }
    }
    return result;
};

;

export { TRANSPORT_CODES, STOP_REASONS, transport_diagnostics_SYSCALLS, REQUEST_ID, RAY_ID, ownDiagnosticValue, safeServerReference, responseReferences, transportDiagnostics };
