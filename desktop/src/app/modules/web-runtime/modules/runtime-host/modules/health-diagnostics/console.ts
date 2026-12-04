import { projectDesktopWebRuntimeStartupError } from '../../../startup-error/utils';
import * as external_node_util_ from 'node:util';




const nativeError = (value, depth = 0)=>{
    if (external_node_util_.types.isNativeError(value)) {
        return {
            error: value,
            depth
        };
    }
    if (!value || typeof value !== 'object' || external_node_util_.types.isProxy(value) || depth >= 2) {
        return undefined;
    }
    for (const key of [
        'error',
        'cause'
    ]){
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor && 'value' in descriptor) {
            const found = nativeError(descriptor.value, depth + 1);
            if (found) {
                return found;
            }
        }
    }
    return undefined;
};
const argumentType = (value)=>{
    if (value === null) {
        return 'null';
    }
    if ((typeof value === 'object' || typeof value === 'function') && external_node_util_.types.isProxy(value)) {
        return 'proxy';
    }
    if (external_node_util_.types.isNativeError(value)) {
        return 'native_error';
    }
    return typeof value;
};
const formattedError = (value)=>{
    if (typeof value !== 'string' || value.length > 16384) {
        return undefined;
    }
    const stack = (0,external_node_util_.stripVTControlCharacters)(value);
    const match = /^\s*(?:⨯\s*)?\[?([A-Za-z]+Error|Error)(?: \[[A-Z_0-9]+\])?:/u.exec(stack);
    if (!match) {
        return undefined;
    }
    const error = projectDesktopWebRuntimeStartupError({
        name: match[1],
        stack
    });
    if (!error.name || !error.locations?.length) {
        return undefined;
    }
    return {
        source: 'observed_formatted_console_error',
        error
    };
};
/** Inspect only own data slots and fixed wrapper keys; never format a console value. */ const inspectDesktopWebRuntimeHealthConsole = (arguments_, context)=>{
    const argumentTypes = [];
    let diagnostic;
    let fallback;
    let shape = {};
    let count = 0;
    let projection = 'none';
    try {
        if (!Array.isArray(arguments_) || external_node_util_.types.isProxy(arguments_)) {
            throw new Error('Console argument slots are unavailable.');
        }
        const length = Object.getOwnPropertyDescriptor(arguments_, 'length')?.value;
        if (typeof length !== 'number' || !Number.isSafeInteger(length) || length < 0) {
            throw new Error('Console argument count is unavailable.');
        }
        count = Math.min(1024, length);
        for(let index = 0; index < Math.min(32, length); index += 1){
            const descriptor = Object.getOwnPropertyDescriptor(arguments_, String(index));
            if (descriptor && !('value' in descriptor)) {
                argumentTypes.push('accessor');
                continue;
            }
            const value = descriptor?.value;
            argumentTypes.push(argumentType(value));
            if (!diagnostic) {
                const found = nativeError(value);
                if (found) {
                    const error = projectDesktopWebRuntimeStartupError(found.error);
                    shape = {
                        nativeErrorIndex: index,
                        wrappedErrorDepth: found.depth
                    };
                    if (Object.keys(error).length > 0) {
                        diagnostic = {
                            source: 'observed_console_error',
                            error
                        };
                        projection = 'native';
                    } else {
                        projection = 'rejected';
                    }
                }
            }
            if (!fallback) {
                const candidate = formattedError(value);
                if (candidate) {
                    fallback = {
                        diagnostic: candidate,
                        index
                    };
                }
            }
        }
        if (!diagnostic && fallback) {
            diagnostic = fallback.diagnostic;
            shape = {
                ...shape,
                formattedErrorIndex: fallback.index
            };
            projection = 'formatted';
        }
        const callsiteLocations = projectDesktopWebRuntimeStartupError(new Error()).locations;
        if (callsiteLocations?.length) {
            shape = {
                ...shape,
                callsiteLocations
            };
        }
    } catch  {
        projection = 'inspection_failed';
    }
    return {
        observation: Object.freeze({
            ...context,
            argumentCount: count,
            inspectedCount: argumentTypes.length,
            argumentTypes: Object.freeze(argumentTypes),
            projection,
            ...shape
        }),
        ...diagnostic ? {
            diagnostic
        } : {}
    };
};

;

export { nativeError, argumentType, formattedError, inspectDesktopWebRuntimeHealthConsole };
