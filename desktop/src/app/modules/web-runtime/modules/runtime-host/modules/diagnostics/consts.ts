import * as __wp_7598 from 'node:crypto';


const DESKTOP_WEB_RUNTIME_HOST_DIAGNOSTIC_CHANNELS = Object.freeze({
    httpError: 'http.client.request.error',
    httpFinish: 'http.client.response.finish',
    httpStart: 'http.client.request.start',
    undiciCreate: 'undici:request:create',
    undiciError: 'undici:request:error',
    undiciHeaders: 'undici:request:headers',
    undiciTrailers: 'undici:request:trailers'
});
const DESKTOP_WEB_RUNTIME_HOST_ERROR_CODE_PATTERN = /^(?:E[A-Z0-9_]{1,63}|ABORT_ERR|CERT_[A-Z0-9_]{1,58}|HPE_[A-Z0-9_]{1,59}|UND_ERR_[A-Z0-9_]{1,55}|net::ERR_[A-Z0-9_]{1,55})$/u;
const DESKTOP_WEB_RUNTIME_HOST_ERROR_NAMES = Object.freeze([
    'AbortError',
    'Error',
    'SystemError',
    'TimeoutError',
    'TypeError'
]);
const DESKTOP_WEB_RUNTIME_HOST_TELEMETRY_SUFFIXES = Object.freeze([
    'posthog.com',
    'sentry.io'
]);

// EXTERNAL MODULE: external "node:crypto"
var external_node_crypto_ = __wp_7598;
;

export { DESKTOP_WEB_RUNTIME_HOST_DIAGNOSTIC_CHANNELS, DESKTOP_WEB_RUNTIME_HOST_ERROR_CODE_PATTERN, DESKTOP_WEB_RUNTIME_HOST_ERROR_NAMES, DESKTOP_WEB_RUNTIME_HOST_TELEMETRY_SUFFIXES, external_node_crypto_ };
