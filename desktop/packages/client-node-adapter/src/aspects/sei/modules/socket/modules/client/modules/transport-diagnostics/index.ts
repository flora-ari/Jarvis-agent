import * as external_node_perf_hooks_ from 'node:perf_hooks';
import * as external_node_diagnostics_channel_ from 'node:diagnostics_channel';




const transport_diagnostics_REQUEST_ID = /^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/iu;
const transport_diagnostics_RAY_ID = /^[a-f0-9]{16,32}-[A-Z]{3}$/u;
const transport_diagnostics_ERROR_CODES = new Set([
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
const modules_transport_diagnostics_SYSCALLS = new Set([
    'getaddrinfo',
    'connect',
    'read',
    'write'
]);
const transport_diagnostics_own = (value, key)=>{
    if (typeof value !== 'object' || value === null) {
        return undefined;
    }
    try {
        return Object.getOwnPropertyDescriptor(value, key)?.value;
    } catch  {
        return undefined;
    }
};
/** One opening request only. Matching URLs and request objects never leave this instance. */ class NodeWebSocketProbe {
    constructor(url){
        this.started = external_node_perf_hooks_.performance.now();
        this.active = true;
        this.result = {
            source: 'node-undici',
            requestObserved: false
        };
        this.created = (data)=>{
            try {
                const request = transport_diagnostics_own(data, 'request');
                if (!this.active || this.request || typeof request !== 'object' || request === null) {
                    return;
                }
                const origin = transport_diagnostics_own(request, 'origin');
                const normalized = typeof origin === 'string' ? origin : origin instanceof URL ? new URL(URL.prototype.toString.call(origin)).origin : undefined;
                if (transport_diagnostics_own(request, 'upgrade') !== 'websocket' || transport_diagnostics_own(request, 'method') !== 'GET' || normalized !== this.origin || transport_diagnostics_own(request, 'path') !== this.path) {
                    return;
                }
                this.request = request;
                this.result.requestObserved = true;
            } catch  {
            // Diagnostics must never throw from a synchronous Undici channel subscriber.
            }
        };
        this.headers = (data)=>{
            try {
                if (!this.active || !this.request || transport_diagnostics_own(data, 'request') !== this.request) {
                    return;
                }
                const response = transport_diagnostics_own(data, 'response');
                const status = transport_diagnostics_own(response, 'statusCode');
                if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) {
                    this.result.responseStatus = status;
                }
                const headers = transport_diagnostics_own(response, 'headers');
                if (!Array.isArray(headers)) {
                    return;
                }
                for(let index = 0; index + 1 < Math.min(headers.length, 128); index += 2){
                    const nameBytes = transport_diagnostics_own(headers, String(index));
                    const valueBytes = transport_diagnostics_own(headers, String(index + 1));
                    if (!Buffer.isBuffer(nameBytes) || nameBytes.length > 64 || !Buffer.isBuffer(valueBytes) || valueBytes.length > 128) {
                        continue;
                    }
                    const name = nameBytes.toString('ascii').toLowerCase();
                    if (name !== 'x-request-id' && name !== 'cf-ray') {
                        continue;
                    }
                    const value = valueBytes.toString('ascii');
                    if ((name === 'x-request-id' ? transport_diagnostics_REQUEST_ID : transport_diagnostics_RAY_ID).test(value)) {
                        this.result[name === 'x-request-id' ? 'requestId' : 'rayId'] = value;
                    }
                }
            } catch  {
            // Header parsing is metadata-only and cannot affect the upgrade result.
            }
        };
        this.failed = (data)=>{
            try {
                if (!this.active || !this.request || transport_diagnostics_own(data, 'request') !== this.request) {
                    return;
                }
                let error = transport_diagnostics_own(data, 'error');
                for(let depth = 0; depth < 4; depth += 1){
                    const code = transport_diagnostics_own(error, 'code');
                    if (typeof code === 'string' && transport_diagnostics_ERROR_CODES.has(code)) {
                        this.result.errorCode = code;
                        const errno = transport_diagnostics_own(error, 'errno');
                        const syscall = transport_diagnostics_own(error, 'syscall');
                        if (typeof errno === 'number' && Number.isInteger(errno) && errno >= -2147483648 && errno <= 2147483647) {
                            this.result.errorErrno = errno;
                        }
                        if (typeof syscall === 'string' && modules_transport_diagnostics_SYSCALLS.has(syscall)) {
                            this.result.errorSyscall = syscall;
                        }
                        break;
                    }
                    error = transport_diagnostics_own(error, 'cause');
                }
            } catch  {
            // A malformed optional observation cannot affect the WebSocket request.
            }
        };
        try {
            const parsed = new URL(url);
            if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
                this.active = false;
                return;
            }
            parsed.protocol = parsed.protocol === 'ws:' ? 'http:' : 'https:';
            this.origin = parsed.origin;
            this.path = `${parsed.pathname}${parsed.search}`;
            (0,external_node_diagnostics_channel_.channel)('undici:request:create').subscribe(this.created);
            (0,external_node_diagnostics_channel_.channel)('undici:request:headers').subscribe(this.headers);
            (0,external_node_diagnostics_channel_.channel)('undici:request:error').subscribe(this.failed);
            this.timer = setTimeout(()=>this.stop('timeout'), 60000);
            this.timer.unref();
        } catch  {
            this.stop('constructor_error');
        }
    }
    snapshot() {
        return Object.freeze({
            ...this.result,
            elapsedMs: this.result.elapsedMs ?? Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.started))
        });
    }
    stop(reason) {
        if (!this.active) {
            return;
        }
        this.active = false;
        this.result.stopReason = reason;
        this.result.elapsedMs = Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.started));
        clearTimeout(this.timer);
        this.timer = undefined;
        (0,external_node_diagnostics_channel_.channel)('undici:request:create').unsubscribe(this.created);
        (0,external_node_diagnostics_channel_.channel)('undici:request:headers').unsubscribe(this.headers);
        (0,external_node_diagnostics_channel_.channel)('undici:request:error').unsubscribe(this.failed);
        this.origin = undefined;
        this.path = undefined;
        this.request = undefined;
    }
}
/** Uses Node's existing handshake observations; creates no additional network request. */ const nodeWebSocketDiagnostics = (Base)=>{
    const probes = new WeakMap();
    class DiagnosticWebSocket extends Base {
        constructor(url){
            const probe = new NodeWebSocketProbe(url);
            try {
                super(url);
            } catch (error) {
                probe.stop('constructor_error');
                throw error;
            }
            probes.set(this, probe);
            this.addEventListener('open', ()=>probe.stop('open'), {
                once: true
            });
            this.addEventListener('error', ()=>probe.stop('error'), {
                once: true
            });
            this.addEventListener('close', ()=>probe.stop('close'), {
                once: true
            });
        }
        close(code, reason) {
            try {
                super.close(code, reason);
            } finally{
                probes.get(this)?.stop('close');
            }
        }
    }
    return {
        webSocket: DiagnosticWebSocket,
        readTransportDiagnostics: (socket)=>probes.get(socket)?.snapshot()
    };
};

;

export { transport_diagnostics_REQUEST_ID, transport_diagnostics_RAY_ID, transport_diagnostics_ERROR_CODES, modules_transport_diagnostics_SYSCALLS, transport_diagnostics_own, NodeWebSocketProbe, nodeWebSocketDiagnostics };
