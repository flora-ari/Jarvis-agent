import { isLoopbackHostname } from '../../../../../consts/local-mode.mjs';
import { AUTHORITATIVE_HEADER_NAMES } from './consts';



const utils_hasExactOrigin = (value, expectedOrigin)=>{
    try {
        return new URL(value).origin === new URL(expectedOrigin).origin;
    } catch  {
        return false;
    }
};
const hasExactHttpsOrigin = (value, expectedOrigin, localMode = false)=>{
    try {
        const url = new URL(value);
        const expected = new URL(expectedOrigin);
        return !url.username && !url.password && url.origin === expected.origin && (url.protocol === 'https:' && expected.protocol === 'https:' || localMode && url.protocol === 'http:' && expected.protocol === 'http:' && isLoopbackHostname(expected.hostname));
    } catch  {
        return false;
    }
};
const hasExactSecureWebSocketOrigin = (value, expectedOrigin, localMode = false)=>{
    try {
        const url = new URL(value);
        const expected = new URL(expectedOrigin);
        return !url.username && !url.password && url.host === expected.host && (url.protocol === 'wss:' && expected.protocol === 'https:' || localMode && url.protocol === 'ws:' && expected.protocol === 'http:' && isLoopbackHostname(expected.hostname));
    } catch  {
        return false;
    }
};
const applyAuthoritativeRequestHeaders = (requestHeaders, authoritativeHeaders)=>({
        ...Object.fromEntries(Object.entries(requestHeaders).filter(([name])=>!AUTHORITATIVE_HEADER_NAMES.has(name.toLowerCase()) && !Object.keys(authoritativeHeaders).some((authoritativeName)=>authoritativeName.toLowerCase() === name.toLowerCase()))),
        ...authoritativeHeaders
    });

;

export { utils_hasExactOrigin, hasExactHttpsOrigin, hasExactSecureWebSocketOrigin, applyAuthoritativeRequestHeaders };
