import { DESKTOP_LOCAL_RUNTIME } from './local-runtime';
import { applyDesktopLocalProfiles } from './local-mode.mjs';
import { DESKTOP_CLOUD_PUBLIC_CONFIG_DEFAULTS } from './cloud-public-config';
import { base_RuntimeEnvironment } from '../../packages/platform-interface/contract/base';
import { DESKTOP_WEB_RUNTIME_ORIGINS } from './web-runtime';





const OAUTH_REDIRECT_URI = 'today-connector://auth/callback';
const cloudConfig = typeof {"dev":{"apiBaseUrl":"https://api.mytoday.cn","appUrl":"https://mytoday.cn","baseDomain":"mytoday.cn","betterAuthUrl":"https://auth.mytoday.cn","oidcAuthority":"https://auth.mytoday.cn","oidcClientId":"xvXfWHRQCVifYcFUbMgsZLcuSvxkkFxa","tokenAudience":"https://api.mytoday.cn"},"staging":{"apiBaseUrl":"http://127.0.0.1:8787","appUrl":"https://todayai.cn","baseDomain":"todayai.cn","betterAuthUrl":"http://127.0.0.1:8788","oidcAuthority":"http://127.0.0.1:8788","oidcClientId":"Bh2VwEojzfuJw4kBGuLQf3wxGEoupUnx","tokenAudience":"https://api.todayai.cn"},"prod":{"apiBaseUrl":"https://ai.xiaodaiyang.top","appUrl":"https://ai.xiaodaiyang.top","baseDomain":"xiaodaiyang.top","betterAuthUrl":"https://ai.xiaodaiyang.top","oidcAuthority":"https://ai.xiaodaiyang.top","oidcClientId":"Bh2VwEojzfuJw4kBGuLQf3wxGEoupUnx","tokenAudience":"https://api.todayai.cn"}} === 'undefined' ? DESKTOP_CLOUD_PUBLIC_CONFIG_DEFAULTS : {"dev":{"apiBaseUrl":"https://api.mytoday.cn","appUrl":"https://mytoday.cn","baseDomain":"mytoday.cn","betterAuthUrl":"https://auth.mytoday.cn","oidcAuthority":"https://auth.mytoday.cn","oidcClientId":"xvXfWHRQCVifYcFUbMgsZLcuSvxkkFxa","tokenAudience":"https://api.mytoday.cn"},"staging":{"apiBaseUrl":"http://127.0.0.1:8787","appUrl":"https://todayai.cn","baseDomain":"todayai.cn","betterAuthUrl":"http://127.0.0.1:8788","oidcAuthority":"http://127.0.0.1:8788","oidcClientId":"Bh2VwEojzfuJw4kBGuLQf3wxGEoupUnx","tokenAudience":"https://api.todayai.cn"},"prod":{"apiBaseUrl":"https://ai.xiaodaiyang.top","appUrl":"https://ai.xiaodaiyang.top","baseDomain":"xiaodaiyang.top","betterAuthUrl":"https://ai.xiaodaiyang.top","oidcAuthority":"https://ai.xiaodaiyang.top","oidcClientId":"Bh2VwEojzfuJw4kBGuLQf3wxGEoupUnx","tokenAudience":"https://api.todayai.cn"}};
const resolveAuthCookieDomains = (baseDomain, webOrigin)=>{
    const hostname = new URL(webOrigin).hostname;
    return hostname === baseDomain ? [
        baseDomain
    ] : [
        baseDomain,
        hostname
    ];
};
const cloudAccountProfiles = {
    [base_RuntimeEnvironment.Development]: {
        apiBaseUrl: cloudConfig.dev.apiBaseUrl,
        audience: cloudConfig.dev.tokenAudience,
        authBaseUrl: cloudConfig.dev.betterAuthUrl,
        authCookieDomains: resolveAuthCookieDomains(cloudConfig.dev.baseDomain, cloudConfig.dev.appUrl),
        oauthClientId: cloudConfig.dev.oidcClientId,
        oauthRedirectUri: OAUTH_REDIRECT_URI,
        webOrigin: cloudConfig.dev.appUrl,
        webSessionMirrorOrigin: DESKTOP_WEB_RUNTIME_ORIGINS[base_RuntimeEnvironment.Development]
    },
    [base_RuntimeEnvironment.Staging]: {
        apiBaseUrl: cloudConfig.staging.apiBaseUrl,
        audience: cloudConfig.staging.tokenAudience,
        authBaseUrl: cloudConfig.staging.betterAuthUrl,
        authCookieDomains: resolveAuthCookieDomains(cloudConfig.staging.baseDomain, cloudConfig.staging.appUrl),
        oauthClientId: cloudConfig.staging.oidcClientId,
        oauthRedirectUri: OAUTH_REDIRECT_URI,
        webOrigin: cloudConfig.staging.appUrl,
        webSessionMirrorOrigin: DESKTOP_WEB_RUNTIME_ORIGINS[base_RuntimeEnvironment.Staging]
    },
    [base_RuntimeEnvironment.Production]: {
        apiBaseUrl: cloudConfig.prod.apiBaseUrl,
        audience: cloudConfig.prod.tokenAudience,
        authBaseUrl: cloudConfig.prod.betterAuthUrl,
        authCookieDomains: resolveAuthCookieDomains(cloudConfig.prod.baseDomain, cloudConfig.prod.appUrl),
        oauthClientId: cloudConfig.prod.oidcClientId,
        oauthRedirectUri: OAUTH_REDIRECT_URI,
        webOrigin: cloudConfig.prod.appUrl,
        webSessionMirrorOrigin: DESKTOP_WEB_RUNTIME_ORIGINS[base_RuntimeEnvironment.Production]
    }
};

;

const account_ACCOUNT_CONFIG = applyDesktopLocalProfiles(cloudAccountProfiles, DESKTOP_LOCAL_RUNTIME);

export { OAUTH_REDIRECT_URI, cloudConfig, resolveAuthCookieDomains, account_ACCOUNT_CONFIG, cloudAccountProfiles };
