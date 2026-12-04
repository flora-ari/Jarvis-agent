import { DESKTOP_WEB_RUNTIME_AUTH_HEADER } from '../../../../../../consts';
import { DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER } from '../../../../../../consts';
import { DESKTOP_WEB_RUNTIME_PROBE_HEADER } from '../../../../../../consts';
import { DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER } from '../../../../../../consts';



const readDesktopWebRuntimeDispatchHeaders = (source)=>{
    const headers = new Headers();
    if (Array.isArray(source)) {
        for(let index = 0; index < source.length; index += 2){
            headers.append(String(source[index]), String(source[index + 1]));
        }
        return headers;
    }
    for (const [name, value] of Object.entries(source ?? {})){
        if (value === undefined) {
            continue;
        }
        for (const entry of Array.isArray(value) ? value : [
            value
        ]){
            headers.append(name, String(entry));
        }
    }
    return headers;
};
const createDesktopWebRuntimeDispatchHeaders = (options, surfaceOrigin, token)=>{
    const { headers: source, method } = options;
    const headers = readDesktopWebRuntimeDispatchHeaders(source);
    const origin = headers.get('origin');
    const trafficLane = headers.get('x-traffic-lane');
    const surface = new URL(surfaceOrigin);
    headers.delete(DESKTOP_WEB_RUNTIME_AUTH_HEADER);
    headers.delete(DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER);
    headers.delete(DESKTOP_WEB_RUNTIME_PROBE_HEADER);
    headers.delete(DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER);
    if (token !== undefined) {
        headers.delete('origin');
        headers.delete('x-traffic-lane');
        headers.set(DESKTOP_WEB_RUNTIME_AUTH_HEADER, token);
        headers.set('host', surface.host);
        headers.set('x-forwarded-host', surface.host);
        headers.set('x-forwarded-proto', surface.protocol.slice(0, -1));
        headers.set('x-forwarded-port', '80');
        if (origin !== null && method !== 'GET' && method !== 'HEAD') {
            // The authenticated server wrapper validates the original Action Origin.
            headers.set(DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER, origin);
        }
        if (trafficLane !== null) {
            headers.set(DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER, trafficLane);
        }
    } else {
        // Transport-derived identity is never sent to a cloud redirect destination.
        headers.delete('host');
        headers.delete('x-forwarded-host');
        headers.delete('x-forwarded-proto');
        headers.delete('x-forwarded-port');
    }
    return [
        ...headers.entries()
    ].flat();
};

;

export { readDesktopWebRuntimeDispatchHeaders, createDesktopWebRuntimeDispatchHeaders };
