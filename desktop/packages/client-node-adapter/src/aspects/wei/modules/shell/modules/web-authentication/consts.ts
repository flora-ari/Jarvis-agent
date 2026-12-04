
const WEB_AUTHENTICATION_CALLBACK_SCHEME = 'today-connector';
const WEB_AUTHENTICATION_TIMEOUT_MS = 10 * 60 * 1000;
const WEB_AUTHENTICATION_CALLBACK_FLOW = 'auth_session';
const WEB_AUTHENTICATION_CALLBACK_ROUTES = {
    'connects/callback': {
        host: 'connects',
        pathname: '/callback'
    },
    'macos_channel/callback': {
        host: 'macos_channel',
        pathname: '/callback'
    }
};

;

export { WEB_AUTHENTICATION_CALLBACK_SCHEME, WEB_AUTHENTICATION_TIMEOUT_MS, WEB_AUTHENTICATION_CALLBACK_FLOW, WEB_AUTHENTICATION_CALLBACK_ROUTES };
