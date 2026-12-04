
const AUTHORITATIVE_HEADER_NAMES = new Set([
    'x-app-version',
    'x-client-platform',
    'x-traffic-lane'
]);
const REQUEST_FILTER = {
    urls: [
        '<all_urls>'
    ]
};
/** Keep Chromium response delivery bounded even if account recovery cannot settle. */ const AUTH_RECOVERY_TIMEOUT_MS = 20000;

;

export { AUTHORITATIVE_HEADER_NAMES, REQUEST_FILTER, AUTH_RECOVERY_TIMEOUT_MS };
