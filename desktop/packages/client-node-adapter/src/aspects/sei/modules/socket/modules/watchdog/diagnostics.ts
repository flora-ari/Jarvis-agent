import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { startupErrorDiagnostic } from '../../../logs/modules/startup-failure/diagnostics';
import * as external_node_perf_hooks_ from 'node:perf_hooks';





const SOCKET_STARTUP_PHASE_CODES = Object.freeze({
    auth_context: 1,
    device_profile: 2,
    client_create: 3,
    client_start: 4
});
const SOCKET_STARTUP_CAUSE_CODES = new Set([
    ...Object.values(base_InterfaceErrorCode),
    'EACCES',
    'EPERM',
    'ENOENT',
    'EIO',
    'ENOSPC',
    'ENOMEM',
    'ECONNRESET',
    'ECONNREFUSED',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ETIMEDOUT',
    'ERR_IPC_CHANNEL_CLOSED',
    'ERR_STREAM_DESTROYED',
    'ERR_INVALID_ARG_TYPE',
    'ERR_INVALID_ARG_VALUE',
    'ABORT_ERR'
]);
const SOCKET_STARTUP_CAUSE_NAMES = new Set([
    'Error',
    'TypeError',
    'RangeError',
    'ReferenceError',
    'SyntaxError',
    'URIError',
    'EvalError',
    'AggregateError',
    'AbortError',
    'TimeoutError',
    'SystemError',
    'ContextedError'
]);
const SOCKET_FAILURE_LOCATION = /^(?:app|node|host):\d{1,9}:\d{1,9}$/u;
/** Reuses the error sanitizer; neither messages nor raw stacks enter Socket telemetry. */ const socketStartupFailureSummary = (error)=>{
    const diagnostic = startupErrorDiagnostic(error);
    const causes = Array.isArray(diagnostic.causes) ? diagnostic.causes : [];
    const result = {
        startup_last_failure_cause_code: null,
        startup_last_failure_cause_name: null,
        startup_last_failure_cause_location: null
    };
    for (const item of [
        ...causes,
        diagnostic
    ]){
        if (typeof item !== 'object' || item === null || Array.isArray(item)) {
            continue;
        }
        if (result.startup_last_failure_cause_code === null && typeof item.code === 'string' && SOCKET_STARTUP_CAUSE_CODES.has(item.code)) {
            result.startup_last_failure_cause_code = item.code;
        }
        if (result.startup_last_failure_cause_name === null && typeof item.name === 'string' && SOCKET_STARTUP_CAUSE_NAMES.has(item.name)) {
            result.startup_last_failure_cause_name = item.name;
        }
        if (result.startup_last_failure_cause_location === null && Array.isArray(item.locations)) {
            const location = item.locations.find((value)=>typeof value === 'string' && SOCKET_FAILURE_LOCATION.test(value));
            if (typeof location === 'string') {
                result.startup_last_failure_cause_location = location;
            }
        }
    }
    return result;
};
// Append-only codes for the bounded numeric timeline. Numbers avoid losing the entire
// history when a parser/privacy filter interprets a phase such as "token" as a secret.
const EVENTS = Object.freeze({
    'classic.start': 1,
    'socket.connection_attempt': 2,
    'socket.setup_phase': 3,
    'socket.opening': 4,
    'socket.open': 5,
    'cloud.hello_ack': 6,
    'cloud.resume_ok': 7,
    'socket.connected': 8,
    'socket.error': 9,
    'socket.close': 10,
    'socket.close_watchdog_timeout': 11,
    'socket.reconnect_scheduled': 12,
    'socket.reconnect_fired': 13,
    'socket.reconnect_cancelled': 14,
    'socket.connect_skipped': 15,
    'socket.replacement_yielded': 16,
    'socket.replacement_takeover_scheduled': 17,
    'socket.handshake_timeout': 18,
    'socket.heartbeat_ack_timeout': 19,
    'socket.setup_failed': 20,
    'socket.unauthorized': 21,
    'socket.auth_retry': 22,
    'socket.resume_requested': 23
});
const PHASES = Object.freeze({
    token: 1,
    register: 2,
    ticket: 3,
    opening: 4,
    hello: 5,
    resume: 6,
    accepted: 7
});
const diagnostics_bounded = (value)=>Math.min(2147483647, Math.max(0, Math.round(value)));
class SocketDiagnosticTimeline {
    reset() {
        this.started = external_node_perf_hooks_.performance.now();
        this.sequence = 0;
        this.rows.length = 0;
    }
    observe(type, attempt, phase, code) {
        const event = EVENTS[type];
        if (event === undefined) {
            return;
        }
        this.sequence = diagnostics_bounded(this.sequence + 1);
        this.rows.push([
            this.sequence,
            diagnostics_bounded(external_node_perf_hooks_.performance.now() - this.started),
            event,
            diagnostics_bounded(attempt ?? 0),
            typeof phase === 'string' ? PHASES[phase] ?? 0 : 0,
            diagnostics_bounded(code ?? 0)
        ]);
        if (this.rows.length > 6) {
            this.rows.shift();
        }
    }
    /** Rows: [sequence, elapsedMs, eventCode, attemptId, phaseCode, closeCode]. */ snapshot() {
        return this.rows.map((row)=>[
                ...row
            ]);
    }
    constructor(){
        this.started = external_node_perf_hooks_.performance.now();
        this.sequence = 0;
        this.rows = [];
    }
}
const safeSocketServerReference = (value, kind)=>{
    const pattern = kind === 'request' ? /^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/iu : /^[a-f0-9]{16,32}-[A-Z]{3}$/u;
    return typeof value === 'string' && pattern.test(value) ? value : null;
};

;

export { SOCKET_STARTUP_PHASE_CODES, SOCKET_STARTUP_CAUSE_CODES, SOCKET_STARTUP_CAUSE_NAMES, SOCKET_FAILURE_LOCATION, socketStartupFailureSummary, EVENTS, PHASES, diagnostics_bounded, SocketDiagnosticTimeline, safeSocketServerReference };
