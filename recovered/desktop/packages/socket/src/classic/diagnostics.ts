import { responseReferences } from './transport-diagnostics';



const NETWORK_CODES = new Set([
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
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
    'NETWORK_ERROR',
    'DEADLINE_EXCEEDED',
    'UNAVAILABLE'
]);
const diagnostics_ownValue = (value, key)=>{
    if (typeof value !== 'object' || value === null) {
        return undefined;
    }
    try {
        return Object.getOwnPropertyDescriptor(value, key)?.value;
    } catch  {
        return undefined;
    }
};
const networkErrorCode = (error)=>{
    let current = error;
    let semanticCode;
    for(let depth = 0; depth < 4; depth += 1){
        const code = diagnostics_ownValue(current, 'code');
        if (typeof code === 'string' && NETWORK_CODES.has(code)) {
            if ([
                'NETWORK_ERROR',
                'DEADLINE_EXCEEDED',
                'UNAVAILABLE'
            ].includes(code)) {
                semanticCode ??= code;
            } else {
                return code;
            }
        }
        current = diagnostics_ownValue(current, 'cause');
    }
    return semanticCode;
};
/** Observation state only: never owns a connection, timer, retry or thrown error. */ class ClassicSocketDiagnostics {
    constructor(emit){
        this.emit = emit;
        this.sequence = 0;
        this.current = null;
    }
    get attemptId() {
        return this.current?.id ?? 0;
    }
    start() {
        if (this.current && !this.current.settled) {
            this.finish(this.current, 'cancelled');
        }
        const attempt = {
            id: ++this.sequence,
            settled: false,
            phase: null,
            lastFailure: null
        };
        this.current = attempt;
        this.record('socket.connection_attempt', {
            attemptId: attempt.id,
            result: 'started'
        });
        return attempt;
    }
    skip(reason) {
        this.record('socket.connect_skipped', {
            attemptId: this.attemptId,
            reason
        });
    }
    begin(attempt, phase, timeoutMs) {
        if (!this.active(attempt)) {
            return;
        }
        attempt.phase = {
            name: phase,
            started: performance.now(),
            ...timeoutMs === undefined ? {} : {
                timeoutMs
            }
        };
        this.record('socket.setup_phase', {
            attemptId: attempt.id,
            phase,
            result: 'started',
            ...timeoutMs === undefined ? {} : {
                timeoutMs
            }
        });
    }
    response(attempt, phase, status, response) {
        if (this.active(attempt) && attempt.phase?.name === phase && Number.isInteger(status) && status >= 100 && status <= 599) {
            attempt.phase.status = status;
            attempt.phase.references = responseReferences(response);
        }
    }
    settle(attempt, result, options = {}) {
        const phase = attempt.phase;
        if (!this.active(attempt) || !phase) {
            return;
        }
        attempt.phase = null;
        const errorCode = result === 'failed' ? networkErrorCode(options.error) : undefined;
        const errorStatus = result === 'failed' ? diagnostics_ownValue(options.error, 'status') : undefined;
        const status = phase.status ?? (typeof errorStatus === 'number' && Number.isInteger(errorStatus) && errorStatus >= 100 && errorStatus <= 599 ? errorStatus : undefined);
        const errorKind = options.errorKind ?? (errorCode === 'DEADLINE_EXCEEDED' ? 'timeout' : status !== undefined && status >= 400 ? 'http' : errorCode !== undefined && errorCode !== 'UNAVAILABLE' ? 'network' : status !== undefined ? 'protocol' : 'other');
        const failure = {
            phase: phase.name,
            ...status === undefined ? {} : {
                status
            },
            ...errorCode === undefined ? {} : {
                errorCode
            },
            errorKind,
            ...phase.references
        };
        if (result === 'failed') {
            attempt.lastFailure = failure;
        }
        this.record('socket.setup_phase', {
            attemptId: attempt.id,
            phase: phase.name,
            result,
            durationMs: Math.max(0, Math.round(performance.now() - phase.started)),
            ...phase.timeoutMs === undefined ? {} : {
                timeoutMs: phase.timeoutMs
            },
            ...status === undefined ? {} : {
                status
            },
            ...phase.references,
            ...result === 'failed' ? {
                errorKind,
                ...errorCode === undefined ? {} : {
                    errorCode
                }
            } : {}
        });
    }
    finish(attempt, result) {
        if (!this.active(attempt)) {
            return;
        }
        if (attempt.phase) {
            this.settle(attempt, 'cancelled');
        }
        attempt.settled = true;
        this.record('socket.connection_attempt', {
            attemptId: attempt.id,
            result
        });
    }
    cancel() {
        if (this.current) {
            this.finish(this.current, 'cancelled');
        }
    }
    active(attempt) {
        return this.current === attempt && !attempt.settled;
    }
    record(type, payload) {
        try {
            this.emit({
                type,
                direction: 'internal',
                socketStatus: 'reconnecting',
                payload,
                timestamp: new Date().toISOString()
            });
        } catch  {
        // New observations must not let a debug consumer alter transport behavior.
        }
    }
}

;

export { NETWORK_CODES, diagnostics_ownValue, networkErrorCode, ClassicSocketDiagnostics };
