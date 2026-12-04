import * as external_node_path_ from 'node:path';




const APP_ENVIRONMENTS = {
    dev: 'development',
    staging: 'staging',
    prod: 'production'
};
const WINDOWS_RUNTIME_ENVIRONMENT_KEYS = [
    'APPDATA',
    'LOCALAPPDATA',
    'SystemDrive',
    'SystemRoot',
    'TEMP',
    'TMP',
    'USERPROFILE',
    'windir'
];
const readEnvironmentValue = (environment, ...keys)=>{
    for (const key of keys){
        const value = environment[key]?.trim();
        if (value) {
            return value;
        }
    }
};
const buildDesktopWebRuntimeProcessEnvironment = (httpProxy, environment)=>{
    const processEnvironment = {
        NEXT_TELEMETRY_DISABLED: '1',
        NODE_ENV: 'production'
    };
    for (const key of WINDOWS_RUNTIME_ENVIRONMENT_KEYS){
        const value = environment[key]?.trim();
        if (value) {
            processEnvironment[key] = value;
        }
    }
    const extraCaCertificates = readEnvironmentValue(environment, 'NODE_EXTRA_CA_CERTS');
    if (extraCaCertificates) {
        if (!(0,external_node_path_.isAbsolute)(extraCaCertificates)) {
            throw new Error('NODE_EXTRA_CA_CERTS must be an absolute file path');
        }
        processEnvironment.NODE_EXTRA_CA_CERTS = extraCaCertificates;
    }
    if (!httpProxy) {
        return processEnvironment;
    }
    const proxyUrl = `http://${httpProxy}`;
    return {
        ...processEnvironment,
        TODAY_HTTP_PROXY: proxyUrl
    };
};
const buildDesktopWebRuntimeEnvironment = (endpoint, profile)=>({
        APP_ENV: APP_ENVIRONMENTS[endpoint.environment],
        LOCALHOST_BFF: 'true',
        NEXT_PUBLIC_API_URL: profile.apiBaseUrl,
        NEXT_PUBLIC_APP_URL: profile.webOrigin,
        NEXT_PUBLIC_BASE_DOMAIN: profile.authCookieDomains[0] ?? new URL(profile.webOrigin).hostname,
        NEXT_PUBLIC_BETTER_AUTH_URL: profile.authBaseUrl,
        NEXT_PUBLIC_OIDC_AUTHORITY: profile.authBaseUrl,
        NEXT_PUBLIC_OIDC_CLIENT_ID: profile.oauthClientId,
        NEXT_PUBLIC_TOKEN_AUDIENCE: profile.audience,
        NEXT_TELEMETRY_DISABLED: '1',
        NODE_ENV: 'production',
        OIDC_INTERNAL_AUTHORITY: profile.authBaseUrl,
        ...(profile.localAuthEnabled ? {
            TODAY_DESKTOP_LOCAL_MODE: '1',
            TODAY_LOCAL_API_ORIGIN: profile.apiBaseUrl,
            TODAY_LOCAL_AUTH_ORIGIN: profile.authBaseUrl
        } : {})
    });
const takeDesktopWebRuntimeTextPrefix = (value, maxBytes = (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_TEXT_MAX_BYTES */8192))=>{
    const bytes = Buffer.from(value);
    if (bytes.byteLength <= maxBytes) {
        return {
            message: value,
            truncated: false
        };
    }
    let end = maxBytes;
    while(end > 0 && (bytes[end] ?? 0) >= 0x80 && (bytes[end] ?? 0) < 0xc0){
        end -= 1;
    }
    return {
        message: bytes.subarray(0, end).toString('utf8'),
        truncated: true
    };
};

;

export { APP_ENVIRONMENTS, WINDOWS_RUNTIME_ENVIRONMENT_KEYS, readEnvironmentValue, buildDesktopWebRuntimeProcessEnvironment, buildDesktopWebRuntimeEnvironment, takeDesktopWebRuntimeTextPrefix };
