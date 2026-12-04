import * as external_node_util_ from 'node:util';



const utils_nativeStackGetter = Object.getOwnPropertyDescriptor(new Error(), 'stack')?.get;
const utils_initialStackFormatter = Object.getOwnPropertyDescriptor(Error, 'prepareStackTrace');
const nextStackFormatters = new Set();
const utils_errorNames = new Set([
    'Error',
    'TypeError',
    'RangeError',
    'ReferenceError',
    'SyntaxError',
    'URIError',
    'EvalError',
    'AggregateError',
    'AbortError',
    'TimeoutError',
    'SystemError',
    'ContextedError'
]);
const utils_errorCodes = new Set([
    ...Array.from((0,external_node_util_.getSystemErrorMap)().values(), ([name])=>name),
    'ABORT_ERR',
    'MODULE_NOT_FOUND',
    'ERR_MODULE_NOT_FOUND',
    'ERR_REQUIRE_ESM',
    'ERR_REQUIRE_ASYNC_MODULE',
    'ERR_INVALID_ARG_TYPE',
    'ERR_INVALID_ARG_VALUE',
    'ERR_INVALID_PACKAGE_CONFIG',
    'ERR_PACKAGE_PATH_NOT_EXPORTED',
    'ERR_UNKNOWN_FILE_EXTENSION',
    'ERR_DLOPEN_FAILED',
    'ERR_IPC_CHANNEL_CLOSED',
    'ERR_STREAM_DESTROYED'
]);
const locationPattern = /^(?:(?:host|next_start|node)|(?:next_chunk|next_root):[a-z0-9_-]{7}):\d{1,9}:\d{1,9}$/u;
/** Read only Next's already initialized module; never initialize a module for diagnostics. */ const registerDesktopWebRuntimeNextStackFormatter = (requireRuntime)=>{
    try {
        const modulePath = requireRuntime.resolve('next/dist/server/patch-error-inspect');
        const cached = requireRuntime.cache[modulePath];
        if (!cached) {
            return;
        }
        const { patchErrorInspectNodeJS } = cached.exports;
        if (typeof patchErrorInspectNodeJS !== 'function') {
            return;
        }
        // The trusted Next patch changes only this private constructor/prototype. Do not
        // replace the process formatter or materialize the original exception differently.
        class DiagnosticError extends Error {
        }
        patchErrorInspectNodeJS(DiagnosticError);
        const formatter = Object.getOwnPropertyDescriptor(DiagnosticError, 'prepareStackTrace');
        if (formatter && 'value' in formatter && typeof formatter.value === 'function') {
            nextStackFormatters.add(formatter.value);
        }
    } catch  {
    // Cache lookup and formatter registration must preserve the original startup result.
    }
};
const startup_error_utils_ownValue = (value, key)=>{
    try {
        if (value !== null && typeof value === 'object' && !external_node_util_.types.isProxy(value)) {
            return Object.getOwnPropertyDescriptor(value, key)?.value;
        }
    } catch  {
    // Inspect only own data properties; thrown values may be hostile.
    }
    return undefined;
};
const nativePrototypes = (value)=>{
    if (!external_node_util_.types.isNativeError(value)) {
        return undefined;
    }
    const result = [];
    let prototype = Object.getPrototypeOf(value);
    while(prototype !== null && result.length < 5){
        if (external_node_util_.types.isProxy(prototype)) {
            return undefined;
        }
        result.push(prototype);
        prototype = Object.getPrototypeOf(prototype);
    }
    return prototype === null ? result : undefined;
};
const readStack = (value, prototypes)=>{
    const stack = startup_error_utils_ownValue(value, 'stack');
    if (typeof stack === 'string' || !utils_nativeStackGetter || !prototypes) {
        return stack;
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, 'stack');
    const formatter = Object.getOwnPropertyDescriptor(Error, 'prepareStackTrace');
    const trustedFormatter = formatter === undefined || 'value' in formatter && (formatter.value === undefined || utils_initialStackFormatter !== undefined && 'value' in utils_initialStackFormatter && formatter.value === utils_initialStackFormatter.value || nextStackFormatters.has(formatter.value));
    if (descriptor?.get !== utils_nativeStackGetter || !trustedFormatter) {
        return undefined;
    }
    for (const key of [
        'name',
        'message'
    ]){
        for (const owner of [
            value,
            ...prototypes
        ]){
            const property = Object.getOwnPropertyDescriptor(owner, key);
            if (!property) {
                continue;
            }
            if (!('value' in property) || property.value !== undefined && typeof property.value !== 'string') {
                return undefined;
            }
            break;
        }
    }
    return utils_nativeStackGetter.call(value);
};
const projectDetail = (value)=>{
    const detail = {};
    const name = startup_error_utils_ownValue(value, 'name');
    const code = startup_error_utils_ownValue(value, 'code');
    const prototypes = nativePrototypes(value);
    if (typeof name === 'string' && utils_errorNames.has(name)) {
        detail.name = name;
    } else if (prototypes) {
        for (const constructor of [
            TypeError,
            RangeError,
            ReferenceError,
            SyntaxError,
            URIError,
            EvalError,
            AggregateError,
            Error
        ]){
            if (prototypes.includes(constructor.prototype)) {
                detail.name = constructor.name;
                break;
            }
        }
    }
    if (typeof code === 'string' && utils_errorCodes.has(code)) {
        detail.code = code;
    }
    const stack = readStack(value, prototypes);
    if (typeof stack === 'string') {
        const locations = [];
        for (const line of stack.slice(0, 16384).split('\n').slice(1, 21)){
            const position = /:(\d{1,9}):(\d{1,9})\)?$/u.exec(line);
            if (!position || !/^\s+at /u.test(line) || /\beval\b/u.test(line)) {
                continue;
            }
            const kind = /[/\\]web-runtime-host\.cjs:/u.test(line) ? 'host' : /[/\\]next[/\\]dist[/\\]server[/\\]lib[/\\]start-server\.js:/u.test(line) ? 'next_start' : /\bnode:/u.test(line) ? 'node' : undefined;
            if (kind) {
                locations.push(`${kind}:${position[1]}:${position[2]}`);
            } else {
                const chunk = /[/\\]\.next[/\\]server[/\\]chunks[/\\](?:\[root-of-the-server\]__([a-z0-9_-]{7})|_([a-z0-9_-]{7}))\._\.js:\d{1,9}:\d{1,9}\)?$/u.exec(line);
                if (chunk) {
                    const kind = chunk[1] === undefined ? 'next_chunk' : 'next_root';
                    locations.push(`${kind}:${chunk[1] ?? chunk[2]}:${position[1]}:${position[2]}`);
                }
            }
            if (locations.length === 8) {
                break;
            }
        }
        if (locations.length > 0) {
            detail.locations = locations;
        }
    }
    return detail;
};
/** Bounded exception metadata for startup markers; never copy text, paths or object contents. */ const projectDesktopWebRuntimeStartupError = (error)=>{
    try {
        const result = projectDetail(error);
        const causes = [];
        const visited = new Set([
            error
        ]);
        let cause = startup_error_utils_ownValue(error, 'cause');
        for(let depth = 0; depth < 3 && cause !== undefined && !visited.has(cause); depth += 1){
            visited.add(cause);
            const detail = projectDetail(cause);
            if (Object.keys(detail).length > 0) {
                causes.push(detail);
            }
            cause = startup_error_utils_ownValue(cause, 'cause');
        }
        return {
            ...result,
            ...causes.length === 0 ? {} : {
                causes
            }
        };
    } catch  {
        return {};
    }
};
const recordValues = (value, allowed)=>{
    if (value === null || typeof value !== 'object' || Array.isArray(value) || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    const result = {};
    for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))){
        if (!allowed.includes(key) || !('value' in descriptor)) {
            return undefined;
        }
        result[key] = descriptor.value;
    }
    return result;
};
const arrayValues = (value, limit)=>{
    if (!Array.isArray(value) || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    const length = startup_error_utils_ownValue(value, 'length');
    if (typeof length !== 'number' || length > limit) {
        return undefined;
    }
    const result = [];
    for(let index = 0; index < length; index += 1){
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor || !('value' in descriptor)) {
            return undefined;
        }
        result.push(descriptor.value);
    }
    return result;
};
const parseDetail = (value)=>{
    if (value.name !== undefined && (typeof value.name !== 'string' || !utils_errorNames.has(value.name)) || value.code !== undefined && (typeof value.code !== 'string' || !utils_errorCodes.has(value.code))) {
        return undefined;
    }
    const locations = value.locations === undefined ? undefined : arrayValues(value.locations, 8);
    if (value.locations !== undefined && (!locations || locations.some((location)=>typeof location !== 'string' || !locationPattern.test(location)))) {
        return undefined;
    }
    return {
        ...value.name === undefined ? {} : {
            name: value.name
        },
        ...value.code === undefined ? {} : {
            code: value.code
        },
        ...locations === undefined ? {} : {
            locations: locations
        }
    };
};
/** Reject malformed IPC projections, including accessors and fields outside the schema. */ const parseDesktopWebRuntimeStartupError = (value)=>{
    try {
        const record = recordValues(value, [
            'name',
            'code',
            'locations',
            'causes'
        ]);
        const detail = record === undefined ? undefined : parseDetail(record);
        if (!record || !detail) {
            return undefined;
        }
        if (record.causes === undefined) {
            return detail;
        }
        const values = arrayValues(record.causes, 3);
        if (!values) {
            return undefined;
        }
        const causes = [];
        for (const value of values){
            const record = recordValues(value, [
                'name',
                'code',
                'locations'
            ]);
            const cause = record === undefined ? undefined : parseDetail(record);
            if (!cause) {
                return undefined;
            }
            causes.push(cause);
        }
        return {
            ...detail,
            causes
        };
    } catch  {
        return undefined;
    }
};

;

export { utils_nativeStackGetter, utils_initialStackFormatter, nextStackFormatters, utils_errorNames, utils_errorCodes, locationPattern, registerDesktopWebRuntimeNextStackFormatter, startup_error_utils_ownValue, nativePrototypes, readStack, projectDetail, projectDesktopWebRuntimeStartupError, recordValues, arrayValues, parseDetail, parseDesktopWebRuntimeStartupError };
