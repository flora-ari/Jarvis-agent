import { UserSocketClientProvider } from '../client/index';
import * as external_electron_ from 'electron';
import * as external_node_perf_hooks_ from 'node:perf_hooks';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









const NETWORK_ERROR_CODES = new Set([
    'ECONNRESET',
    'ECONNREFUSED',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ETIMEDOUT',
    'ENETUNREACH',
    'EHOSTUNREACH',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_BODY_TIMEOUT',
    'CERT_HAS_EXPIRED',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'ERR_TLS_CERT_ALTNAME_INVALID',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
]);
const safeNetworkErrorCode = (error)=>{
    let current = error;
    for(let depth = 0; depth < 3 && typeof current === 'object' && current !== null; depth += 1){
        const value = current;
        if (typeof value.code === 'string' && NETWORK_ERROR_CODES.has(value.code)) {
            return value.code;
        }
        current = value.cause;
    }
    return null;
};
class SocketWatchdogNetwork {
    online() {
        try {
            return external_electron_.net.isOnline();
        } catch  {
            return null;
        }
    }
    async check(apiBaseUrl, signal, trafficLane) {
        const online = this.online();
        const startedAt = external_node_perf_hooks_.performance.now();
        const result = {
            online,
            nodeProxyConfigured: Boolean(process.env.TODAY_HTTP_PROXY?.trim()),
            chromiumProxyConfigured: null,
            status: null,
            durationMs: 0,
            error: null,
            errorCode: null
        };
        if (online !== true) {
            return {
                ...result,
                error: 'offline'
            };
        }
        const controller = new AbortController();
        const cancel = ()=>controller.abort();
        const timeout = setTimeout(cancel, (/* inlined export .SOCKET_WATCHDOG_HEALTH_TIMEOUT_MS */5000));
        const aborted = new Promise((_resolve, reject)=>{
            controller.signal.addEventListener('abort', ()=>reject(new Error('cancelled')), {
                once: true
            });
        });
        signal.addEventListener('abort', cancel, {
            once: true
        });
        if (signal.aborted) {
            controller.abort();
        }
        try {
            const url = new URL('/health', apiBaseUrl).href;
            const proxy = this.readProxy(url);
            const request = async ()=>{
                const response = await this.clientProvider.request(url, {
                    method: 'GET',
                    ...trafficLane ? {
                        headers: {
                            'X-Traffic-Lane': trafficLane
                        }
                    } : {},
                    signal: controller.signal,
                    credentials: 'omit',
                    redirect: 'error',
                    cache: 'no-store'
                });
                if (!controller.signal.aborted) {
                    result.status = response.status;
                    result.error = response.status === 200 ? null : 'http_error';
                }
                // The public health endpoint needs no credentials or response-body diagnostics.
                try {
                    await response.body?.cancel();
                } catch  {
                // Closing an unused response body cannot change the health result.
                }
            };
            await Promise.race([
                request(),
                aborted
            ]);
            result.chromiumProxyConfigured = await proxy;
        } catch (error) {
            result.error = signal.aborted ? 'cancelled' : controller.signal.aborted ? 'timeout' : 'network_error';
            result.errorCode = safeNetworkErrorCode(error);
        } finally{
            clearTimeout(timeout);
            signal.removeEventListener('abort', cancel);
            result.durationMs = Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - startedAt));
        }
        return Object.freeze({
            ...result
        });
    }
    async readProxy(url) {
        let timer;
        try {
            const resolution = async ()=>{
                const value = await external_electron_.session.defaultSession.resolveProxy(url);
                return value.split(';').some((entry)=>{
                    const mode = entry.trim().toUpperCase();
                    return mode !== '' && mode !== 'DIRECT';
                });
            };
            return await Promise.race([
                resolution(),
                new Promise((resolve)=>{
                    timer = setTimeout(()=>resolve(null), 1000);
                })
            ]);
        } catch  {
            return null;
        } finally{
            clearTimeout(timer);
        }
    }
}
__decorate([
    inject(UserSocketClientProvider),
    __metadata("design:type", typeof UserSocketClientProvider === "undefined" ? Object : UserSocketClientProvider)
], SocketWatchdogNetwork.prototype, "clientProvider", void 0);
SocketWatchdogNetwork = __decorate([
    injectable()
], SocketWatchdogNetwork);

;

export { NETWORK_ERROR_CODES, safeNetworkErrorCode, SocketWatchdogNetwork };
