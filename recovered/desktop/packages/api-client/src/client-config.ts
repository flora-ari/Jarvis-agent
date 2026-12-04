import { resolveApiBaseUrl } from '../../auth-client/src/urls';



const createClientConfig = (config)=>({
        ...config,
        baseUrl: resolveApiBaseUrl()
    });

;

export { createClientConfig };
