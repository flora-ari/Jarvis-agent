import { utils_isDesktopWebRuntimeIpcEndpointPath as isDesktopWebRuntimeIpcEndpointPath } from '../ipc-endpoint/utils';
import * as __wp_3136 from 'node:url';



const isDesktopSceneParentOrigin = (value)=>{
    try {
        const origin = new URL(value);
        return origin.protocol === 'http:' && [
            'localhost',
            '127.0.0.1'
        ].includes(origin.hostname) && origin.port !== '' && value === origin.origin;
    } catch  {
        return false;
    }
};
const isLogicalLocalhostOrigin = (value)=>{
    try {
        const origin = new URL(value);
        return origin.protocol === 'http:' && origin.hostname.length > '.localhost'.length && origin.hostname.endsWith('.localhost') && origin.port === '' && value === origin.origin;
    } catch  {
        return false;
    }
};
const isDesktopWebRuntimeLaunchMessage = (value)=>{
    if (!value || typeof value !== 'object') {
        return false;
    }
    const candidate = value;
    return candidate.type === 'launch' && isDesktopWebRuntimeIpcEndpointPath(candidate.endpointPath) && typeof candidate.environment === 'object' && typeof candidate.nonce === 'string' && candidate.nonce.length > 0 && typeof candidate.serverPath === 'string' && candidate.serverPath.length > 0 && typeof candidate.surfaceOrigin === 'string' && isLogicalLocalhostOrigin(candidate.surfaceOrigin) && (candidate.sceneParentOrigin === undefined || typeof candidate.sceneParentOrigin === 'string' && isDesktopSceneParentOrigin(candidate.sceneParentOrigin)) && typeof candidate.token === 'string' && candidate.token.length > 0;
};

// EXTERNAL MODULE: external "node:url"
var external_node_url_ = __wp_3136;
;

export { isDesktopSceneParentOrigin, isLogicalLocalhostOrigin, isDesktopWebRuntimeLaunchMessage, external_node_url_ };
