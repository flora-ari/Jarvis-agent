import { DESKTOP_OAUTH_CLIENT_IDS } from './account-public-config';



const DESKTOP_PUBLIC_ENVIRONMENT_KEYS = Object.freeze([
    'NEXT_PUBLIC_API_URL',
    'NEXT_PUBLIC_APP_URL',
    'NEXT_PUBLIC_BASE_DOMAIN',
    'NEXT_PUBLIC_BETTER_AUTH_URL',
    'NEXT_PUBLIC_MOBILE_DOWNLOAD_LINK',
    'NEXT_PUBLIC_OIDC_AUTHORITY',
    'NEXT_PUBLIC_OIDC_CLIENT_ID',
    'NEXT_PUBLIC_TOKEN_AUDIENCE'
]);
const DESKTOP_CLOUD_PUBLIC_CONFIG_DEFAULTS = Object.freeze({
    dev: Object.freeze({
        apiBaseUrl: 'https://api.todayai.dev',
        appUrl: 'https://todayai.dev',
        baseDomain: 'todayai.dev',
        betterAuthUrl: 'https://auth.todayai.dev',
        oidcAuthority: 'https://auth.todayai.dev',
        oidcClientId: DESKTOP_OAUTH_CLIENT_IDS.dev,
        tokenAudience: 'https://api.today.ai'
    }),
    staging: Object.freeze({
        apiBaseUrl: 'https://api.today.ai',
        appUrl: 'https://staging.today.ai',
        baseDomain: 'today.ai',
        betterAuthUrl: 'https://auth.today.ai',
        oidcAuthority: 'https://auth.today.ai',
        oidcClientId: DESKTOP_OAUTH_CLIENT_IDS.staging,
        tokenAudience: 'https://api.today.ai'
    }),
    prod: Object.freeze({
        apiBaseUrl: 'https://ai.xiaodaiyang.top',
        appUrl: 'https://ai.xiaodaiyang.top',
        baseDomain: 'xiaodaiyang.top',
        betterAuthUrl: 'https://ai.xiaodaiyang.top',
        oidcAuthority: 'https://ai.xiaodaiyang.top',
        oidcClientId: DESKTOP_OAUTH_CLIENT_IDS.prod,
        tokenAudience: 'https://api.todayai.cn'
    })
});

;

export { DESKTOP_PUBLIC_ENVIRONMENT_KEYS, DESKTOP_CLOUD_PUBLIC_CONFIG_DEFAULTS };
