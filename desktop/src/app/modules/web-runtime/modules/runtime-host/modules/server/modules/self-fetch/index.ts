import { createDesktopWebRuntimeDispatchHeaders } from './utils';
import { DESKTOP_WEB_RUNTIME_ENDPOINTS } from '../../../../../../consts';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class DesktopWebRuntimeSelfFetch {
    async start(message) {
        this.dispose();
        const originalFetch = globalThis.fetch;
        // Initialize Node's native environment-proxy dispatcher before undici's
        // module initializer can install its own default. This performs no I/O.
        await originalFetch('data:,');
        const { Agent, getGlobalDispatcher } = await import('undici');
        const agent = new Agent({
            connect: {
                socketPath: message.endpointPath
            }
        });
        const installedFetch = async (input, init)=>{
            let url;
            try {
                url = new URL(typeof input === 'object' && 'url' in input ? input.url : String(input));
            } catch  {
                return originalFetch(input, init);
            }
            if (url.protocol !== 'http:' && url.protocol !== 'https:') {
                return originalFetch(input, init);
            }
            const startsAtSurface = url.origin === message.surfaceOrigin;
            if (!startsAtSurface) {
                this.assertExternalOrigin(url.origin);
            }
            const externalDispatcher = init?.dispatcher ?? getGlobalDispatcher();
            const dispatcher = agent.compose((dispatch)=>{
                return (options, handler)=>{
                    const origin = new URL(String(options.origin)).origin;
                    if (origin !== message.surfaceOrigin) {
                        this.assertExternalOrigin(origin);
                        if (!startsAtSurface) {
                            return externalDispatcher.dispatch(options, handler);
                        }
                        return externalDispatcher.dispatch({
                            ...options,
                            headers: createDesktopWebRuntimeDispatchHeaders(options, message.surfaceOrigin, undefined)
                        }, handler);
                    }
                    return dispatch({
                        ...options,
                        headers: createDesktopWebRuntimeDispatchHeaders(options, message.surfaceOrigin, message.token)
                    }, handler);
                };
            });
            // Native fetch owns redirects, replayability, response metadata and stream
            // backpressure. Only the per-hop connection and private headers change.
            return originalFetch(input, {
                ...init,
                dispatcher
            });
        };
        this.originalFetch = originalFetch;
        this.installedFetch = installedFetch;
        this.agent = agent;
        // Install before loading Next so its cache-aware fetch wraps this transport.
        globalThis.fetch = installedFetch;
    }
    dispose() {
        if (this.installedFetch && globalThis.fetch === this.installedFetch && this.originalFetch) {
            globalThis.fetch = this.originalFetch;
        }
        if (this.agent) {
            this.agent.destroy(null, ()=>{});
        }
        this.agent = undefined;
        this.installedFetch = undefined;
        this.originalFetch = undefined;
    }
    assertExternalOrigin(origin) {
        if (Object.values(DESKTOP_WEB_RUNTIME_ENDPOINTS).some((endpoint)=>endpoint.origin === origin)) {
            throw new TypeError('The requested packaged Web runtime is unavailable.');
        }
    }
}
DesktopWebRuntimeSelfFetch = __decorate([
    injectable()
], DesktopWebRuntimeSelfFetch);

;

export { DesktopWebRuntimeSelfFetch };
