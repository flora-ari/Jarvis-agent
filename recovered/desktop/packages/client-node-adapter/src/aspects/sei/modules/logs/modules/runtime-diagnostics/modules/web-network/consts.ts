
const WEB_NETWORK_REQUEST_EVENT_ID = 'network_request';
const WEB_NETWORK_REQUEST_FILTER = Object.freeze({
    urls: [
        'http://*/*',
        'https://*/*'
    ]
});
const WEB_NETWORK_RESOURCE_TYPES = new Set([
    'mainFrame',
    'other',
    'subFrame',
    'xhr'
]);

;

export { WEB_NETWORK_REQUEST_EVENT_ID, WEB_NETWORK_REQUEST_FILTER, WEB_NETWORK_RESOURCE_TYPES };
