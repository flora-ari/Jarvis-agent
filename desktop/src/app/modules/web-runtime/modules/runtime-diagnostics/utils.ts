import { parseDesktopWebRuntimeResourceDiagnostic } from '../resource-diagnostics/index';
import { DESKTOP_WEB_RUNTIME_STARTUP_PHASES } from '../../consts';
import { parseDesktopWebRuntimeStartupError } from '../startup-error/utils';
import { parseDesktopWebRuntimeHealthError } from '../health-error/utils';
import { parseDesktopWebRuntimeHealthObservation } from '../health-error/utils';
import { DESKTOP_WEB_RUNTIME_DIAGNOSTIC_MESSAGE_TYPE } from '../../consts';
import { projectDesktopWebRuntimeStartupError } from '../startup-error/utils';
import * as external_node_util_ from 'node:util';







const runtime_diagnostics_utils_isRecord = (value)=>{
    try {
        if (value === null || typeof value !== 'object' || external_node_util_.types.isProxy(value) || Array.isArray(value)) {
            return false;
        }
        const prototype = Object.getPrototypeOf(value);
        return (prototype === Object.prototype || prototype === null) && Object.values(Object.getOwnPropertyDescriptors(value)).every((descriptor)=>'value' in descriptor);
    } catch  {
        return false;
    }
};
const runtime_diagnostics_utils_hasOnlyKeys = (value, keys)=>Object.keys(value).every((key)=>keys.has(key));
const utils_isBoundedString = (value, maxBytes)=>typeof value === 'string' && Buffer.byteLength(value) <= maxBytes;
const isOptionalBoundedString = (value, maxBytes)=>value === undefined || utils_isBoundedString(value, maxBytes);
const isSafeDuration = (value)=>typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
const isNonNegativeSafeInteger = (value)=>typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isStatusCode = (value)=>value === undefined || typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599;
const parseStartupDiagnostic = (value)=>{
    if (value.kind === 'startup-resource' && runtime_diagnostics_utils_hasOnlyKeys(value, new Set([
        'kind',
        'resourceDiagnostic'
    ]))) {
        const resourceDiagnostic = parseDesktopWebRuntimeResourceDiagnostic(value.resourceDiagnostic);
        if (resourceDiagnostic) {
            return {
                kind: 'startup-resource',
                resourceDiagnostic
            };
        }
    }
    if (value.kind === 'startup-module' && runtime_diagnostics_utils_hasOnlyKeys(value, new Set([
        'kind',
        'moduleLoad'
    ])) && runtime_diagnostics_utils_isRecord(value.moduleLoad)) {
        const detail = value.moduleLoad;
        const hash = (value)=>value === undefined || typeof value === 'string' && /^[a-f0-9]{7}$/u.test(value);
        const bounded = (value, max)=>typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
        if (runtime_diagnostics_utils_hasOnlyKeys(detail, new Set([
            'phase',
            'state',
            'idHash',
            'parentHash',
            'sequence',
            'depth',
            'elapsedMs'
        ])) && (detail.phase === 'next_entry_load' || detail.phase === 'next_server_load' || detail.phase === 'next_start') && (detail.state === 'pending' || detail.state === 'returned' || detail.state === 'threw' || detail.state === 'limit_reached') && hash(detail.idHash) && hash(detail.parentHash) && bounded(detail.sequence, 6144) && bounded(detail.depth, 64) && bounded(detail.elapsedMs, 60000)) {
            return {
                kind: 'startup-module',
                moduleLoad: {
                    phase: detail.phase,
                    state: detail.state,
                    sequence: detail.sequence,
                    depth: detail.depth,
                    elapsedMs: detail.elapsedMs,
                    ...detail.idHash === undefined ? {} : {
                        idHash: detail.idHash
                    },
                    ...detail.parentHash === undefined ? {} : {
                        parentHash: detail.parentHash
                    }
                }
            };
        }
    }
    if (value.kind === 'startup-phase' && runtime_diagnostics_utils_hasOnlyKeys(value, new Set([
        'kind',
        'phase'
    ])) && typeof value.phase === 'string' && DESKTOP_WEB_RUNTIME_STARTUP_PHASES.includes(value.phase)) {
        return {
            kind: 'startup-phase',
            phase: value.phase
        };
    }
    if (value.kind === 'startup-error' && runtime_diagnostics_utils_hasOnlyKeys(value, new Set([
        'kind',
        'error'
    ]))) {
        const error = parseDesktopWebRuntimeStartupError(value.error);
        if (error && Object.keys(error).length > 0) {
            return {
                kind: 'startup-error',
                error
            };
        }
    }
    if (value.kind === 'health-error' && runtime_diagnostics_utils_hasOnlyKeys(value, new Set([
        'kind',
        'healthError'
    ]))) {
        const healthError = parseDesktopWebRuntimeHealthError(value.healthError);
        if (healthError) {
            return {
                kind: 'health-error',
                healthError
            };
        }
    }
    if (value.kind === 'health-observation' && runtime_diagnostics_utils_hasOnlyKeys(value, new Set([
        'kind',
        'observation',
        'healthError'
    ]))) {
        const observation = parseDesktopWebRuntimeHealthObservation(value.observation);
        const healthError = parseDesktopWebRuntimeHealthError(value.healthError);
        if (observation && (value.healthError === undefined || healthError)) {
            return {
                kind: 'health-observation',
                observation,
                ...healthError ? {
                    healthError
                } : {}
            };
        }
    }
    return undefined;
};
const parseConsoleDiagnostic = (value)=>{
    const keys = new Set([
        'byteLength',
        'kind',
        'message',
        'severity',
        'truncated'
    ]);
    if (value.kind !== 'console-message' || !runtime_diagnostics_utils_hasOnlyKeys(value, keys) || !isNonNegativeSafeInteger(value.byteLength) || !utils_isBoundedString(value.message, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_TEXT_MAX_BYTES */8192)) || value.severity !== 'error' && value.severity !== 'warning' || typeof value.truncated !== 'boolean') {
        return undefined;
    }
    return {
        byteLength: value.byteLength,
        kind: 'console-message',
        message: value.message,
        severity: value.severity,
        truncated: value.truncated
    };
};
const parseNetworkDiagnostic = (value)=>{
    if (value.kind !== 'network-request' || !utils_isBoundedString(value.method, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_METHOD_MAX_BYTES */64)) || !utils_isBoundedString(value.url, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_URL_MAX_BYTES */4096)) || !isSafeDuration(value.durationMs) || value.transport !== 'node_http' && value.transport !== 'undici') {
        return undefined;
    }
    if (value.outcome === 'completed') {
        const keys = new Set([
            'contentType',
            'durationMs',
            'kind',
            'method',
            'outcome',
            'statusCode',
            'transport',
            'url'
        ]);
        if (!runtime_diagnostics_utils_hasOnlyKeys(value, keys) || !isStatusCode(value.statusCode) || !isOptionalBoundedString(value.contentType, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_CONTENT_TYPE_MAX_BYTES */512))) {
            return undefined;
        }
        return {
            kind: 'network-request',
            method: value.method,
            url: value.url,
            outcome: value.outcome,
            durationMs: value.durationMs,
            transport: value.transport,
            ...value.statusCode === undefined ? {} : {
                statusCode: value.statusCode
            },
            ...value.contentType === undefined ? {} : {
                contentType: value.contentType
            }
        };
    }
    if (value.outcome !== 'failed') {
        return undefined;
    }
    const keys = new Set([
        'durationMs',
        'errorCode',
        'kind',
        'method',
        'outcome',
        'transport',
        'url'
    ]);
    if (!runtime_diagnostics_utils_hasOnlyKeys(value, keys) || !isOptionalBoundedString(value.errorCode, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_ERROR_CODE_MAX_BYTES */128))) {
        return undefined;
    }
    return {
        kind: 'network-request',
        method: value.method,
        url: value.url,
        outcome: value.outcome,
        durationMs: value.durationMs,
        transport: value.transport,
        ...value.errorCode === undefined ? {} : {
            errorCode: value.errorCode
        }
    };
};
const parseProcessFailureDiagnostic = (value)=>{
    const keys = new Set([
        'errorCode',
        'kind',
        'reason'
    ]);
    if (value.kind !== 'process-failure' || !runtime_diagnostics_utils_hasOnlyKeys(value, keys) || value.reason !== 'uncaught_exception' || !isOptionalBoundedString(value.errorCode, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_ERROR_CODE_MAX_BYTES */128))) {
        return undefined;
    }
    return {
        kind: 'process-failure',
        reason: value.reason,
        ...value.errorCode === undefined ? {} : {
            errorCode: value.errorCode
        }
    };
};
const parseRateLimitDiagnostic = (value)=>{
    const keys = new Set([
        'kind',
        'level',
        'limit',
        'source',
        'windowMs'
    ]);
    if (value.kind !== 'rate-limited' || !runtime_diagnostics_utils_hasOnlyKeys(value, keys) || value.level !== 'error' && value.level !== 'log' && value.level !== 'warning' || value.source !== 'console-message' && value.source !== 'network-request' || value.limit !== (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_EVENT_LIMIT */240) || value.windowMs !== (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_EVENT_WINDOW_MS */60000)) {
        return undefined;
    }
    return {
        kind: 'rate-limited',
        level: value.level,
        limit: value.limit,
        source: value.source,
        windowMs: value.windowMs
    };
};
const parseDesktopWebRuntimeDiagnosticMessage = (value, nonce)=>{
    if (!runtime_diagnostics_utils_isRecord(value)) {
        return undefined;
    }
    const messageKeys = new Set([
        'diagnostic',
        'nonce',
        'type'
    ]);
    if (!runtime_diagnostics_utils_hasOnlyKeys(value, messageKeys) || value.type !== DESKTOP_WEB_RUNTIME_DIAGNOSTIC_MESSAGE_TYPE || value.nonce !== nonce || !runtime_diagnostics_utils_isRecord(value.diagnostic)) {
        return undefined;
    }
    const diagnostic = parseStartupDiagnostic(value.diagnostic) ?? parseConsoleDiagnostic(value.diagnostic) ?? parseNetworkDiagnostic(value.diagnostic) ?? parseProcessFailureDiagnostic(value.diagnostic) ?? parseRateLimitDiagnostic(value.diagnostic);
    if (!diagnostic) {
        return undefined;
    }
    return {
        diagnostic,
        nonce,
        type: 'diagnostic'
    };
};
const readDesktopWebRuntimeErrorCode = (value)=>{
    if (!runtime_diagnostics_utils_isRecord(value) && !external_node_util_.types.isNativeError(value)) {
        return undefined;
    }
    const code = Object.getOwnPropertyDescriptor(value, 'code')?.value;
    const name = Object.getOwnPropertyDescriptor(value, 'name')?.value;
    const candidate = typeof code === 'string' ? code : name ?? projectDesktopWebRuntimeStartupError(value).name;
    if (!utils_isBoundedString(candidate, (/* inlined export .DESKTOP_WEB_RUNTIME_DIAGNOSTIC_ERROR_CODE_MAX_BYTES */128))) {
        return undefined;
    }
    return candidate;
};

;

export { runtime_diagnostics_utils_isRecord, runtime_diagnostics_utils_hasOnlyKeys, utils_isBoundedString, isOptionalBoundedString, isSafeDuration, isNonNegativeSafeInteger, isStatusCode, parseStartupDiagnostic, parseConsoleDiagnostic, parseNetworkDiagnostic, parseProcessFailureDiagnostic, parseRateLimitDiagnostic, parseDesktopWebRuntimeDiagnosticMessage, readDesktopWebRuntimeErrorCode };
