import { OAUTH_PROVIDER_IDS } from './consts';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { accessTokenDeadline } from '../../type';
import { isPlainObject as lodash_es_isPlainObject, isString as lodash_es_isString, isEmpty as lodash_es_isEmpty, isNumber as lodash_es_isNumber, isSafeInteger as lodash_es_isSafeInteger, isFinite as lodash_es_isFinite } from 'lodash-es';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_perf_hooks_ from 'node:perf_hooks';









const REGISTRATION_RESTRICTION_MARKERS = [
    'private beta with limited access',
    'not allowed to register',
    'not in the allowlist',
    'not on the allowlist',
    'cannot be used here',
    '@todayai.email'
];
const SAFE_REGISTRATION_RESTRICTION_MESSAGE = "We're in private beta with limited access. Thanks for your interest—stay tuned!";
const isAccountOAuthProviderId = (value)=>OAUTH_PROVIDER_IDS.includes(value);
const utils_isJsonObject = (value)=>lodash_es_isPlainObject(value);
const asNonEmptyString = (value)=>{
    if (!lodash_es_isString(value)) {
        return undefined;
    }
    const normalized = value.trim();
    if (lodash_es_isEmpty(normalized)) {
        return undefined;
    }
    return normalized;
};
const readRegistrationRestrictionMessages = (value)=>{
    const message = asNonEmptyString(value);
    if (message) {
        return [
            message
        ];
    }
    if (!utils_isJsonObject(value)) {
        return [];
    }
    const data = utils_isJsonObject(value['data']) ? value['data'] : undefined;
    const body = utils_isJsonObject(value['body']) ? value['body'] : undefined;
    const cause = utils_isJsonObject(value['cause']) ? value['cause'] : undefined;
    return [
        value['message'],
        data?.['message'],
        body?.['message'],
        cause?.['message']
    ].flatMap((candidate)=>{
        const normalized = asNonEmptyString(candidate);
        return normalized ? [
            normalized
        ] : [];
    });
};
const getSafeRegistrationRestrictionMessage = (...values)=>{
    for (const value of values){
        for (const message of readRegistrationRestrictionMessages(value)){
            if (REGISTRATION_RESTRICTION_MARKERS.some((marker)=>message.toLowerCase().includes(marker))) {
                return SAFE_REGISTRATION_RESTRICTION_MESSAGE;
            }
        }
    }
    return null;
};
const normalizeEmail = (email)=>{
    const normalized = email.trim().toLowerCase();
    const separator = normalized.indexOf('@');
    if (lodash_es_isEmpty(normalized) || normalized.length > (/* inlined export .EMAIL_LIMIT */254) || separator <= 0 || separator !== normalized.lastIndexOf('@') || separator === normalized.length - 1 || /\s/u.test(normalized)) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Enter a valid email address.');
    }
    return normalized;
};
const normalizeEmailCode = (code)=>{
    const normalized = code.trim();
    if (!/^\d{6}$/u.test(normalized)) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Enter the six-digit verification code.');
    }
    return normalized;
};
const normalizePhoneNumber = (phoneNumber, allowPhoneAliases = false)=>{
    const normalized = phoneNumber.trim();
    const isPhoneAlias = allowPhoneAliases && /^\+861[3-9]\d{9}9\d{2}$/u.test(normalized);
    if (!isPhoneAlias && !/^\+[1-9]\d{1,14}$/u.test(normalized)) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Enter a valid E.164 phone number.');
    }
    return normalized;
};
const matchesCallback = (candidate, expected)=>candidate.protocol === expected.protocol && !candidate.username && !candidate.password && candidate.hostname === expected.hostname && candidate.port === expected.port && candidate.pathname === expected.pathname;
const base64Url = (value)=>Buffer.from(value).toString('base64url');
const defaultSha256 = async (value)=>new Uint8Array((0,external_node_crypto_.createHash)('sha256').update(value).digest());
const readJwtPayload = (token)=>{
    const parts = token.split('.');
    const payload = parts[1];
    if (parts.length !== 3 || !payload) {
        return undefined;
    }
    try {
        const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (utils_isJsonObject(decoded)) {
            return decoded;
        }
    } catch  {
        return undefined;
    }
};
const readJwtTimestamp = (value)=>{
    if (!lodash_es_isNumber(value)) {
        return undefined;
    }
    const time = value * 1000;
    if (lodash_es_isSafeInteger(time) && time > 0) {
        return time;
    }
};
const readJwtExpiry = (token)=>readJwtTimestamp(readJwtPayload(token)?.['exp']);
const readAuthResponseDate = (response)=>{
    const date = response.headers.get('Date');
    if (!date) {
        return undefined;
    }
    const time = Date.parse(date);
    // Reject ambiguous values such as multiple Date headers or a numeric clock value.
    if (lodash_es_isFinite(time) && new Date(time).toUTCString() === date) {
        return time;
    }
};
const resolveTokenExpiry = (accessToken, expiresInSeconds, response, requestStartedAt)=>{
    if (!lodash_es_isFinite(expiresInSeconds) || expiresInSeconds <= 0 || expiresInSeconds > 60 * 60 * 24 * 30) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned an invalid token lifetime.');
    }
    const now = Date.now();
    const elapsedAt = external_node_perf_hooks_.performance.now();
    const jwt = readJwtPayload(accessToken);
    const jwtExpiry = readJwtTimestamp(jwt?.['exp']);
    const issuedAt = readJwtTimestamp(jwt?.['iat']);
    const responseDate = readAuthResponseDate(response);
    const declaredLifetime = Math.floor(expiresInSeconds * 1000);
    const responseAgeSeconds = Number(response.headers.get('Age') ?? '0');
    const responseAge = Math.max(0, responseAgeSeconds) * 1000;
    if (!lodash_es_isSafeInteger(responseAge)) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The authentication service returned an invalid token response age.');
    }
    let remaining = declaredLifetime - responseAge;
    // A fresh token response can be timed from its lifetime if there is no server timestamp.
    // Never compare a server JWT timestamp with the local wall clock.
    const serverNow = Math.max(responseDate ?? 0, issuedAt ?? 0);
    if (jwtExpiry !== undefined && serverNow > 0) {
        remaining = Math.min(remaining, jwtExpiry - serverNow - responseAge);
    }
    if (serverNow > 0) {
        // Account for time in flight and the one-second precision of HTTP Date.
        remaining -= Math.ceil(elapsedAt - requestStartedAt);
    }
    if (responseDate !== undefined) {
        remaining -= 1000;
    }
    const expiresAt = now + remaining;
    if (!lodash_es_isSafeInteger(expiresAt) || remaining <= 0) {
        // This response cannot be used, but it does not say the refresh credential was revoked.
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The authentication service returned an expired access token.');
    }
    return {
        accessTokenExpiresAt: expiresAt,
        [accessTokenDeadline]: elapsedAt + remaining
    };
};
const readAccessTokenRemainingMs = (token, now)=>{
    const deadline = token[accessTokenDeadline];
    if (deadline !== undefined) {
        return Math.floor(deadline - external_node_perf_hooks_.performance.now());
    }
    return token.accessTokenExpiresAt - now;
};
const projectAccessTokenExpiry = (token, now = Date.now())=>now + readAccessTokenRemainingMs(token, now);
const assertAccessToken = (value)=>{
    const token = asNonEmptyString(value);
    if (!token || token.length > (/* inlined export .ACCESS_TOKEN_LIMIT */16384)) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned invalid credentials.');
    }
    return token;
};
const assertRefreshCredential = (value, source, terminal = false)=>{
    const credential = asNonEmptyString(value);
    if (!credential || credential.length > (/* inlined export .ACCESS_TOKEN_LIMIT */16384)) {
        if (terminal) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The stored account session is no longer valid.', {
                terminal: true
            });
        }
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned incomplete credentials.');
    }
    if (source === 'better-auth-session' && credential.split('.').length === 3) {
        if (terminal) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The stored account session is no longer valid.', {
                terminal: true
            });
        }
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned an invalid session credential.');
    }
    return credential;
};

;

export { REGISTRATION_RESTRICTION_MARKERS, SAFE_REGISTRATION_RESTRICTION_MESSAGE, isAccountOAuthProviderId, utils_isJsonObject, asNonEmptyString, readRegistrationRestrictionMessages, getSafeRegistrationRestrictionMessage, normalizeEmail, normalizeEmailCode, normalizePhoneNumber, matchesCallback, base64Url, defaultSha256, readJwtPayload, readJwtTimestamp, readJwtExpiry, readAuthResponseDate, resolveTokenExpiry, readAccessTokenRemainingMs, projectAccessTokenExpiry, assertAccessToken, assertRefreshCredential };
