import { parseDesktopWebRuntimeStartupError } from '../startup-error/utils';
import * as external_node_util_ from 'node:util';





const observationFlags = [
    'requestReceived',
    'responseHeaders',
    'responseFinished',
    'listenerSettled',
    'requestErrorObserved',
    'consoleErrorObserved',
    'nativeErrorObserved',
    'errorProjectionRejected',
    'errorAccepted',
    'timedOut'
];
const readData = (value)=>{
    if (!value || typeof value !== 'object' || Array.isArray(value) || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    const entries = Object.entries(Object.getOwnPropertyDescriptors(value));
    if (entries.some(([, descriptor])=>!('value' in descriptor))) {
        return undefined;
    }
    return Object.fromEntries(entries.map(([key, descriptor])=>[
            key,
            descriptor.value
        ]));
};
const boundedInteger = (value, maximum)=>typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= maximum;
const parseTimings = (value)=>{
    const data = readData(value);
    const keys = [
        'elapsedMs',
        'headersMs',
        'finishedMs',
        'listenerSettledMs',
        'lastConsoleMs',
        'requestErrorMs'
    ];
    if (!data || !boundedInteger(data.elapsedMs, 60000) || Object.keys(data).some((key)=>!keys.includes(key)) || Object.values(data).some((number)=>!boundedInteger(number, data.elapsedMs))) {
        return undefined;
    }
    return data;
};
const parseConsoleObservation = (value)=>{
    const data = readData(value);
    const keys = [
        'callCount',
        'argumentCount',
        'inspectedCount',
        'argumentTypes',
        'nativeErrorIndex',
        'wrappedErrorDepth',
        'formattedErrorIndex',
        'afterHeaders',
        'afterFinish',
        'afterListenerSettled',
        'projection',
        'callsiteLocations',
        'detachedError'
    ];
    const types_ = data?.argumentTypes;
    const argumentTypes = [];
    const allowedTypes = new Set([
        'null',
        'undefined',
        'string',
        'number',
        'boolean',
        'bigint',
        'symbol',
        'function',
        'object',
        'proxy',
        'native_error',
        'accessor'
    ]);
    if (!data || Object.keys(data).some((key)=>!keys.includes(key)) || !boundedInteger(data.callCount, 1024) || !boundedInteger(data.argumentCount, 1024) || !boundedInteger(data.inspectedCount, 32) || data.inspectedCount > data.argumentCount || !Array.isArray(types_) || external_node_util_.types.isProxy(types_) || types_.length !== data.inspectedCount) {
        return undefined;
    }
    for(let index = 0; index < types_.length; index += 1){
        const descriptor = Object.getOwnPropertyDescriptor(types_, String(index));
        if (!descriptor || !('value' in descriptor) || !allowedTypes.has(descriptor.value)) {
            return undefined;
        }
        argumentTypes.push(descriptor.value);
    }
    for (const key of [
        'nativeErrorIndex',
        'formattedErrorIndex'
    ]){
        if (data[key] !== undefined && (!boundedInteger(data[key], 31) || data[key] >= data.inspectedCount)) {
            return undefined;
        }
    }
    if (data.wrappedErrorDepth !== undefined && (!boundedInteger(data.wrappedErrorDepth, 2) || data.nativeErrorIndex === undefined) || [
        'afterHeaders',
        'afterFinish',
        'afterListenerSettled'
    ].some((key)=>typeof data[key] !== 'boolean') || typeof data.projection !== 'string' || ![
        'none',
        'native',
        'formatted',
        'rejected',
        'inspection_failed'
    ].includes(data.projection)) {
        return undefined;
    }
    const locations = data.callsiteLocations === undefined ? undefined : parseDesktopWebRuntimeStartupError({
        locations: data.callsiteLocations
    })?.locations;
    if (data.callsiteLocations !== undefined && !locations) {
        return undefined;
    }
    const detachedError = data.detachedError === undefined ? undefined : parseDesktopWebRuntimeStartupError(data.detachedError);
    if (data.detachedError !== undefined && (!detachedError || detachedError.causes !== undefined || data.afterListenerSettled !== true)) {
        return undefined;
    }
    return {
        ...data,
        argumentTypes,
        ...locations ? {
            callsiteLocations: locations
        } : {},
        ...detachedError ? {
            detachedError
        } : {}
    };
};
const parseDesktopWebRuntimeHealthObservation = (value)=>{
    try {
        if (!value || typeof value !== 'object' || Array.isArray(value) || external_node_util_.types.isProxy(value)) {
            return undefined;
        }
        const descriptors = Object.getOwnPropertyDescriptors(value);
        const keys = new Set([
            ...observationFlags,
            'responseStatus',
            'console',
            'timings',
            'consoleOutsideContextCount'
        ]);
        if (Object.keys(descriptors).some((key)=>!keys.has(key))) {
            return undefined;
        }
        const observation = {};
        for (const key of observationFlags){
            const descriptor = descriptors[key];
            if (!descriptor || !('value' in descriptor) || typeof descriptor.value !== 'boolean') {
                return undefined;
            }
            observation[key] = descriptor.value;
        }
        const status = descriptors.responseStatus;
        if (status !== undefined) {
            if (!('value' in status) || typeof status.value !== 'number' || !Number.isInteger(status.value) || status.value < 100 || status.value > 599) {
                return undefined;
            }
            observation.responseStatus = status.value;
        }
        for (const [key, parse] of [
            [
                'console',
                parseConsoleObservation
            ],
            [
                'timings',
                parseTimings
            ]
        ]){
            const descriptor = descriptors[key];
            if (!descriptor) {
                continue;
            }
            const parsed = 'value' in descriptor ? parse(descriptor.value) : undefined;
            if (!parsed) {
                return undefined;
            }
            observation[key] = parsed;
        }
        const outside = descriptors.consoleOutsideContextCount;
        if (outside) {
            if (!('value' in outside) || !boundedInteger(outside.value, 1024)) {
                return undefined;
            }
            observation.consoleOutsideContextCount = outside.value;
        }
        return observation;
    } catch  {
        return undefined;
    }
};
const parseDesktopWebRuntimeHealthObservationHeader = (header)=>{
    if (header === null || header.length > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER_LIMIT */4096) || Buffer.byteLength(header) > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER_LIMIT */4096)) {
        return undefined;
    }
    try {
        return parseDesktopWebRuntimeHealthObservation(JSON.parse(header));
    } catch  {
        return undefined;
    }
};
/** Keep monotonic flags and timing evidence when HTTP collection follows earlier IPC pushes. */ const mergeDesktopWebRuntimeHealthObservation = (current, next)=>{
    const result = {
        ...current,
        ...next
    };
    for (const key of observationFlags){
        result[key] = current?.[key] === true || next[key];
    }
    if (current?.timings || next.timings) {
        const timings = {
            ...current?.timings,
            ...next.timings,
            elapsedMs: Math.max(current?.timings?.elapsedMs ?? 0, next.timings?.elapsedMs ?? 0)
        };
        for (const key of [
            'headersMs',
            'finishedMs',
            'listenerSettledMs',
            'requestErrorMs'
        ]){
            const previous = current?.timings?.[key];
            const incoming = next.timings?.[key];
            if (previous !== undefined && incoming !== undefined) {
                timings[key] = Math.min(previous, incoming);
            }
        }
        if (current?.timings?.lastConsoleMs !== undefined || next.timings?.lastConsoleMs !== undefined) {
            timings.lastConsoleMs = Math.max(current?.timings?.lastConsoleMs ?? 0, next.timings?.lastConsoleMs ?? 0);
        }
        result.timings = Object.freeze(timings);
    }
    if ((current?.console?.callCount ?? 0) > (next.console?.callCount ?? 0)) {
        result.console = current?.console;
    }
    if (current?.consoleOutsideContextCount !== undefined || next.consoleOutsideContextCount !== undefined) {
        result.consoleOutsideContextCount = Math.max(current?.consoleOutsideContextCount ?? 0, next.consoleOutsideContextCount ?? 0);
    }
    if (next.responseStatus === undefined && current?.responseStatus !== undefined) {
        result.responseStatus = current.responseStatus;
    }
    return Object.freeze(result);
};
const serializeDesktopWebRuntimeHealthObservation = (value)=>{
    const observation = parseDesktopWebRuntimeHealthObservation(value);
    if (!observation) {
        return undefined;
    }
    const header = JSON.stringify(observation);
    if (Buffer.byteLength(header) > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER_LIMIT */4096)) {
        return undefined;
    }
    return header;
};
const parseDesktopWebRuntimeHealthError = (value)=>{
    try {
        if (value === null || typeof value !== 'object' || Array.isArray(value) || external_node_util_.types.isProxy(value)) {
            return undefined;
        }
        const descriptors = Object.getOwnPropertyDescriptors(value);
        if (Object.keys(descriptors).some((key)=>key !== 'source' && key !== 'error') || !descriptors.source || !('value' in descriptors.source) || !descriptors.error || !('value' in descriptors.error)) {
            return undefined;
        }
        const source = descriptors.source.value;
        const error = parseDesktopWebRuntimeStartupError(descriptors.error.value);
        const hasDetail = (detail)=>detail.name !== undefined || detail.code !== undefined || Boolean(detail.locations?.length);
        if (source !== 'next_request_error' && source !== 'request_listener_error' && source !== 'observed_console_error' && source !== 'observed_formatted_console_error' || !error || !hasDetail(error) && !error.causes?.some(hasDetail)) {
            return undefined;
        }
        return {
            source,
            error
        };
    } catch  {
        return undefined;
    }
};
const parseDesktopWebRuntimeHealthErrorHeader = (header)=>{
    if (header === null || header.length > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER_LIMIT */4096) || Buffer.byteLength(header) > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER_LIMIT */4096)) {
        return undefined;
    }
    try {
        return parseDesktopWebRuntimeHealthError(JSON.parse(header));
    } catch  {
        return undefined;
    }
};
const serializeDesktopWebRuntimeHealthErrorHeader = (value)=>{
    const diagnostic = parseDesktopWebRuntimeHealthError(value);
    if (!diagnostic) {
        return undefined;
    }
    const header = JSON.stringify(diagnostic);
    if (Buffer.byteLength(header) > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER_LIMIT */4096)) {
        return undefined;
    }
    return header;
};
const preferDesktopWebRuntimeHealthError = (current, next)=>{
    const priority = {
        observed_formatted_console_error: 0,
        observed_console_error: 1,
        request_listener_error: 2,
        next_request_error: 3
    };
    if (current === undefined || priority[current.source] < priority[next.source]) {
        return next;
    }
    return current;
};

;

export { observationFlags, readData, boundedInteger, parseTimings, parseConsoleObservation, parseDesktopWebRuntimeHealthObservation, parseDesktopWebRuntimeHealthObservationHeader, mergeDesktopWebRuntimeHealthObservation, serializeDesktopWebRuntimeHealthObservation, parseDesktopWebRuntimeHealthError, parseDesktopWebRuntimeHealthErrorHeader, serializeDesktopWebRuntimeHealthErrorHeader, preferDesktopWebRuntimeHealthError };
