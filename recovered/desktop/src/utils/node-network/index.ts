import { isDesktopAmbientProxyEnvironmentKey } from '../proxy-environment';
import { resolveDesktopEnvironmentHttpProxy } from '../proxy-environment';
import { DESKTOP_NODE_PROXY_BYPASS_LIST } from '../proxy-environment';
import __http_module from 'node:http'; const external_node_http_default = () => __http_module;
import __https_module from 'node:https'; const external_node_https_default = () => __https_module;
import { isDesktopLoopbackHostname } from '../proxy-environment';
import * as undici from 'undici';






// Called before importing the application owners. Deleting environment variables
// alone does not replace agents that Node created while initializing the process.
const initializeDesktopNodeNetwork = (environment)=>{
    // Also sanitize the child entry point. Its normal launch environment is already
    // allowlisted, but modules loaded later must never discover ambient opt-in flags.
    for (const key of Object.keys(environment)){
        if (isDesktopAmbientProxyEnvironmentKey(key)) {
            delete environment[key];
        }
    }
    const proxy = resolveDesktopEnvironmentHttpProxy(environment);
    const proxyUrl = proxy ? `http://${proxy}` : undefined;
    const proxyEnv = proxyUrl ? {
        HTTP_PROXY: proxyUrl,
        HTTPS_PROXY: proxyUrl,
        NO_PROXY: DESKTOP_NODE_PROXY_BYPASS_LIST
    } : {};
    const options = {
        keepAlive: true,
        scheduling: 'lifo',
        timeout: 5000,
        proxyEnv
    };
    (external_node_http_default()).globalAgent = new (external_node_http_default()).Agent(options);
    (external_node_https_default()).globalAgent = new (external_node_https_default()).Agent(options);
    const dispatcher = new undici.Agent({
        factory: (origin, options)=>{
            if (!proxyUrl || isDesktopLoopbackHostname(new URL(origin).hostname)) {
                return new undici.Pool(origin, options);
            }
            return new undici.ProxyAgent({
                ...options,
                uri: proxyUrl
            });
        }
    });
    (0,undici.setGlobalDispatcher)(dispatcher);
};

;

export { initializeDesktopNodeNetwork };
