import { base_RuntimeEnvironment } from '../../packages/platform-interface/contract/base';
import { DESKTOP_PROTOCOL_CALLBACK_ARGUMENT } from './deep-link-public-config';
import { DESKTOP_PROTOCOL_RESTORE_ARGUMENT } from './deep-link-public-config';
import { DESKTOP_DEEP_LINK_BUILD_SCHEMES } from '../../packages/vars/src/desktop-identity';





const DEEP_LINK_BUILD_KEYS = {
    [base_RuntimeEnvironment.Development]: 'dev',
    [base_RuntimeEnvironment.Staging]: 'staging',
    [base_RuntimeEnvironment.Production]: 'prod'
};
const DESKTOP_OAUTH_CALLBACK_SCHEME = 'today-connector';
const deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT = DESKTOP_PROTOCOL_CALLBACK_ARGUMENT;
const deep_link_DESKTOP_PROTOCOL_RESTORE_ARGUMENT = DESKTOP_PROTOCOL_RESTORE_ARGUMENT;
/**
 * 地区缺省为国际版。发布地区仍作为显式构建身份输入；当前国内与国际版
 * 使用独立的地区与渠道 scheme。
 */ const resolveDesktopDeepLinkScheme = (buildEnvironment, releaseRegion = (/* inlined export .DEFAULT_DESKTOP_RELEASE_REGION */"global"))=>DESKTOP_DEEP_LINK_BUILD_SCHEMES[releaseRegion][DEEP_LINK_BUILD_KEYS[buildEnvironment]];
const LEGACY_BROWSER_TAB_HANDOFF_PARAMS = [
    'handoff_nonce',
    'handoff_deadline'
];
const stripLegacyBrowserTabHandoffParams = (href)=>{
    const url = URL.parse(href);
    if (!url || url.hostname !== 'chat' || url.pathname !== '/send' || !LEGACY_BROWSER_TAB_HANDOFF_PARAMS.some((param)=>url.searchParams.has(param))) {
        return href;
    }
    // Older extensions sent receipt metadata alongside the browser tab reference.
    for (const param of LEGACY_BROWSER_TAB_HANDOFF_PARAMS){
        url.searchParams.delete(param);
    }
    return url.href;
};
const DESKTOP_OAUTH_CALLBACK_HOSTS = new Set([
    'connects',
    'macos_channel'
]);
const isDesktopOAuthCallbackUrl = (value, expectedScheme)=>{
    try {
        const url = new URL(value);
        return (url.protocol === `${expectedScheme}:` || url.protocol === `${DESKTOP_OAUTH_CALLBACK_SCHEME}:` || expectedScheme === 'today-cn' && url.protocol === 'today:' || expectedScheme === 'today-cn-canary' && url.protocol === 'today-canary:') && DESKTOP_OAUTH_CALLBACK_HOSTS.has(url.hostname) && url.pathname === '/callback';
    } catch  {
        return false;
    }
};

;

export { DEEP_LINK_BUILD_KEYS, DESKTOP_OAUTH_CALLBACK_SCHEME, deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT, deep_link_DESKTOP_PROTOCOL_RESTORE_ARGUMENT, resolveDesktopDeepLinkScheme, LEGACY_BROWSER_TAB_HANDOFF_PARAMS, stripLegacyBrowserTabHandoffParams, DESKTOP_OAUTH_CALLBACK_HOSTS, isDesktopOAuthCallbackUrl };
