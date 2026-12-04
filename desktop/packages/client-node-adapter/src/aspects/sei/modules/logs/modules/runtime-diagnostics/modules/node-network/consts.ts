
const NODE_NETWORK_REQUEST_EVENT_ID = 'network_request';
const NODE_NETWORK_CHANNELS = Object.freeze({
    httpError: 'http.client.request.error',
    httpFinish: 'http.client.response.finish',
    httpStart: 'http.client.request.start',
    undiciCreate: 'undici:request:create',
    undiciError: 'undici:request:error',
    undiciHeaders: 'undici:request:headers',
    undiciTrailers: 'undici:request:trailers'
});

;

export { NODE_NETWORK_REQUEST_EVENT_ID, NODE_NETWORK_CHANNELS };
