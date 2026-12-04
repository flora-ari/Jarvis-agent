import { parseLocalOrigin, isLoopbackHostname } from '../../../../../../../../../src/consts/local-mode.mjs';
import { accountConfigurationError } from './diagnostics';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { NATIVE_REDIRECT_PROTOCOLS } from '../authenticator/consts';
import { CLIENT_PLATFORMS } from '../authenticator/consts';
import { isEmpty as lodash_es_isEmpty } from 'lodash-es';






const normalizeHttpsUrl = (value, field, originOnly)=>{
    let url;
    try {
        url = new URL(value);
    } catch (error) {
        throw accountConfigurationError(error, `${field} must be a valid URL.`, field, 'valid_url');
    }
    const { hash, href, origin, password, pathname, protocol, search, username } = url;
    const loopbackHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
    const allowedProtocol = protocol === 'https:' || (protocol === 'http:' && loopbackHost);
    if (!allowedProtocol || username || password) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, `${field} must be an HTTPS URL without credentials.`, field, 'https');
    }
    if (originOnly && (pathname !== '/' || search || hash)) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, `${field} must be an origin.`, field, 'origin');
    }
    if (originOnly) {
        return origin;
    }
    return href.replace(/\/+$/u, '');
};
const assertNonEmpty = (value, field)=>{
    const normalized = value.trim();
    if (lodash_es_isEmpty(normalized)) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, `${field} must not be empty.`, field, 'required');
    }
    return normalized;
};
const normalizeLocalWebOrigin = (value)=>{
    if (value === undefined) {
        return undefined;
    }
    let url;
    try {
        url = new URL(value);
    } catch (error) {
        throw accountConfigurationError(error, 'webSessionMirrorOrigin must be a valid URL.', 'webSessionMirrorOrigin', 'valid_url');
    }
    const { hash, hostname, origin, password, pathname, protocol, search, username } = url;
    const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname.endsWith('.localhost');
    if (protocol !== 'http:' || !isLoopback || username || password || pathname !== '/' || search || hash) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'webSessionMirrorOrigin must be an HTTP loopback origin without credentials.', 'webSessionMirrorOrigin', 'loopback_origin');
    }
    return origin;
};
const normalizeCookieDomain = (value)=>{
    const normalized = value.trim().toLowerCase().replace(/^\./u, '');
    const valid = !lodash_es_isEmpty(normalized) && normalized.length <= 253 && !normalized.includes('..') && normalized.split('.').every((label)=>label.length > 0 && label.length <= 63 && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/u.test(label));
    if (!valid) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'Account Cookie domains must be explicit valid domains.', 'authCookieDomains', 'valid_domain');
    }
    return normalized;
};
const isTrustedCookieDomain = (domain, authHost, webHost)=>{
    if (domain.split('.').length < 2) {
        return false;
    }
    return [
        authHost,
        webHost
    ].some((hostname)=>hostname === domain || hostname.endsWith(`.${domain}`));
};
const resolveAccountAuthenticatorProfile = (profile, environment, clientPlatform)=>{
    const { apiBaseUrl: configuredApiBaseUrl, audience: configuredAudience, authBaseUrl: configuredAuthBaseUrl, authCookieDomains: configuredAuthCookieDomains, oauthClientId: configuredOauthClientId, oauthRedirectUri, webOrigin: configuredWebOrigin, webSessionMirrorOrigin: configuredWebSessionMirrorOrigin } = profile;
    let callback;
    try {
        callback = new URL(oauthRedirectUri);
    } catch (error) {
        throw accountConfigurationError(error, 'The OAuth redirect URI must be a registered application URL.', 'oauthRedirectUri', 'valid_url');
    }
    const { hash, hostname, password, protocol, search, username } = callback;
    const localhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost');
    const allowedProtocol = protocol === 'https:' || NATIVE_REDIRECT_PROTOCOLS.has(protocol) || protocol === 'http:' && localhost;
    if (!allowedProtocol || username || password || !protocol || !hostname || search || hash) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'The OAuth redirect URI must be a registered application URL.', 'oauthRedirectUri', 'registered_callback');
    }
    if (configuredAuthCookieDomains.length === 0) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'At least one account Cookie domain is required.', 'authCookieDomains', 'required');
    }
    if (!CLIENT_PLATFORMS.has(clientPlatform)) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'The desktop client platform is unsupported.', 'clientPlatform', 'supported_platform');
    }
    const authBaseUrl = normalizeHttpsUrl(configuredAuthBaseUrl, 'authBaseUrl', true);
    const apiBaseUrl = normalizeHttpsUrl(configuredApiBaseUrl, 'apiBaseUrl', true);
    const webOrigin = normalizeHttpsUrl(configuredWebOrigin, 'webOrigin', true);
    const webSessionMirrorOrigin = normalizeLocalWebOrigin(configuredWebSessionMirrorOrigin);
    const localAuthEnabled = profile.localAuthEnabled === true;
    if (localAuthEnabled) {
        parseLocalOrigin(authBaseUrl, 'Local Auth');
        parseLocalOrigin(apiBaseUrl, 'Local API');
        if (parseLocalOrigin(webOrigin, 'Local canonical Web') !== apiBaseUrl) {
            throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'Local canonical Web origin must match the API origin.', 'webOrigin', 'local_origin');
        }
    }
    const authHost = new URL(authBaseUrl).hostname;
    const webHost = new URL(webOrigin).hostname;
    const authCookieDomains = [
        ...new Set(configuredAuthCookieDomains.map(value=>localAuthEnabled && isLoopbackHostname(value.trim().toLowerCase()) ? value.trim().toLowerCase() : normalizeCookieDomain(value)))
    ];
    if (!authCookieDomains.includes(webHost)) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'Account Cookie domains must include the Web origin.', 'authCookieDomains', 'web_domain');
    }
    if (authCookieDomains.some((domain)=>!(localAuthEnabled && isLoopbackHostname(domain) && [authHost, webHost].includes(domain)) && !isTrustedCookieDomain(domain, authHost, webHost))) {
        throw accountConfigurationError(base_InterfaceErrorCode.InvalidArgument, 'Account Cookie domains must belong to the Auth or Web origin.', 'authCookieDomains', 'trusted_domain');
    }
    return {
        environment,
        ...(localAuthEnabled ? { localAuthEnabled: true } : {}),
        authBaseUrl,
        apiBaseUrl,
        webOrigin,
        ...webSessionMirrorOrigin ? {
            webSessionMirrorOrigin
        } : {},
        oauthClientId: assertNonEmpty(configuredOauthClientId, 'oauthClientId'),
        oauthRedirectUri,
        audience: normalizeHttpsUrl(configuredAudience, 'audience', true),
        clientPlatform,
        authCookieDomains
    };
};

;

export { normalizeHttpsUrl, assertNonEmpty, normalizeLocalWebOrigin, normalizeCookieDomain, isTrustedCookieDomain, resolveAccountAuthenticatorProfile };
