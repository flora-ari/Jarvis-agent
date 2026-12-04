import { PLATFORM_HOST_JSON_CHARACTER_CLASSES } from './consts';
import { getNativeRpcMethodName } from '../../../../../../../../packages/platform-interface/generated/bridge/node-adapter-peer/services/modules/cross-platform-rpc/modules/traffic-classifier/utils';
import { PLATFORM_HOST_NUMERIC_VERSION } from './consts';
import { PLATFORM_HOST_SAFE_ERROR_CODES } from './consts';
import { PLATFORM_HOST_SAFE_EXIT_SIGNALS } from './consts';
import * as external_node_util_ from 'node:util';





const boundedCounter = (value, maximum)=>{
    if (!Number.isFinite(value)) {
        return 0;
    }
    return Math.max(0, Math.min(maximum, Math.floor(value)));
};
const copyFrameContext = (context)=>({
        bytes: boundedCounter(context.bytes, 0x7fffffff),
        fragments: boundedCounter(context.fragments, 65535),
        sequence: boundedCounter(context.sequence, 0x7fffffff)
    });
const getJsonCharacter = (character)=>{
    if (character === undefined) {
        return 'none';
    }
    const fixed = Object.hasOwn(PLATFORM_HOST_JSON_CHARACTER_CLASSES, character) ? PLATFORM_HOST_JSON_CHARACTER_CLASSES[character] : undefined;
    if (fixed !== undefined) {
        return fixed;
    }
    if (character >= '0' && character <= '9' || character === '-') {
        return 'number';
    }
    if ('tfn'.includes(character)) {
        return 'literal_start';
    }
    if (character.charCodeAt(0) < 0x20) {
        return 'control';
    }
    return 'other';
};
/** One bounded lexical pass, not a second JSON parser or a reconstruction of input text. */ const getPlatformHostRuntimeJsonStructure = (decoded)=>{
    const limit = Math.min(decoded.length, (/* inlined export .PLATFORM_HOST_JSON_STRUCTURE_SCAN_LIMIT */65536));
    const containers = [];
    let first;
    let last;
    let characters = 0;
    let complete = limit === decoded.length;
    let openString = false;
    let openEscape = false;
    let stringControl = false;
    let mismatch = false;
    let rootClosed = false;
    let trailingContent = false;
    for(let index = 0; index < limit; index += 1){
        const character = decoded[index];
        if (!openString && (character === '{' || character === '[') && containers.length === (/* inlined export .PLATFORM_HOST_JSON_STRUCTURE_DEPTH_LIMIT */256)) {
            complete = false;
            break;
        }
        characters = index + 1;
        if (!' \t\r\n'.includes(character)) {
            first ??= character;
            last = character;
            trailingContent ||= rootClosed;
        }
        if (openString) {
            stringControl ||= character.charCodeAt(0) < 0x20;
            if (openEscape) {
                openEscape = false;
            } else if (character === '\\') {
                openEscape = true;
            } else if (character === '"') {
                openString = false;
            }
            continue;
        }
        if (character === '"') {
            openString = true;
        } else if (character === '{' || character === '[') {
            containers.push(character === '{' ? '}' : ']');
        } else if (character === '}' || character === ']') {
            if (containers.at(-1) !== character) {
                mismatch = true;
            } else {
                containers.pop();
                rootClosed ||= !mismatch && containers.length === 0 && (first === '{' || first === '[');
            }
        }
    }
    return {
        first: getJsonCharacter(first),
        last: getJsonCharacter(last),
        characters,
        complete,
        depth: containers.length,
        mismatch,
        openString,
        openEscape,
        stringControl,
        trailingContent
    };
};
const getPlatformHostRuntimeJsonParseContext = (error, decoded)=>{
    const message = getOwnDiagnosticValue(error, 'message');
    const parserMessage = typeof message === 'string' ? message : '';
    const firstContent = decoded.search(/[^ \t\r\n]/u);
    let reason = 'syntax';
    if (parserMessage.startsWith('Unexpected non-whitespace character after JSON at position ')) {
        reason = 'trailing_content';
    } else if (firstContent >= 0 && !'{["-0123456789tfn'.includes(decoded[firstContent])) {
        reason = 'non_json_prefix';
    } else if (firstContent < 0 || parserMessage === 'Unexpected end of JSON input') {
        reason = 'unexpected_end';
    } else if (parserMessage.startsWith('Unterminated string in JSON at position ')) {
        reason = 'unterminated_string';
    } else if (parserMessage.startsWith('Bad escaped character in JSON at position ') || parserMessage.startsWith('Bad Unicode escape in JSON at position ')) {
        reason = 'bad_escape';
    } else if (parserMessage.startsWith('Bad control character in string literal in JSON at position ')) {
        reason = 'bad_control_character';
    } else if (parserMessage.startsWith('Unexpected token ')) {
        reason = 'unexpected_token';
    }
    // Only the fixed terminal parser location is read. The message itself can contain input text.
    const location = / at position (\d{1,10})(?: \(line \d{1,10} column \d{1,10}\))?$/u.exec(parserMessage);
    const offset = location === null ? undefined : Number(location[1]);
    const position = offset !== undefined && Number.isSafeInteger(offset) && offset >= 0 && offset <= decoded.length ? offset : undefined;
    return {
        reason,
        ...position === undefined ? {} : {
            position
        },
        structure: getPlatformHostRuntimeJsonStructure(decoded)
    };
};
const getPlatformHostRuntimeMethod = (method)=>{
    return getNativeRpcMethodName(method) ?? 'other';
};
const getPlatformHostRuntimeMessageContext = (message)=>{
    const method = getOwnDiagnosticValue(message, 'method');
    const id = getOwnDiagnosticValue(message, 'id');
    if (typeof method === 'string') {
        return {
            shape: id === undefined ? 'notification' : 'request',
            method: getPlatformHostRuntimeMethod(method)
        };
    }
    if (id !== undefined && (getOwnDiagnosticValue(message, 'result') !== undefined || getOwnDiagnosticValue(message, 'error') !== undefined)) {
        return {
            shape: 'response'
        };
    }
    return {
        shape: 'other'
    };
};
const getPlatformHostRuntimeErrorClass = (error)=>{
    try {
        if (error instanceof SyntaxError) {
            return 'syntax_error';
        }
        if (error instanceof TypeError) {
            return 'type_error';
        }
        if (error instanceof RangeError) {
            return 'range_error';
        }
        if (error instanceof Error) {
            return 'error';
        }
    } catch  {
    // Revoked proxies and custom prototypes are not safe diagnostic evidence.
    }
    return 'unknown';
};
const getPlatformHostRuntimeRequestId = (message)=>{
    const id = getOwnDiagnosticValue(message, 'id');
    if (typeof id === 'number' && Number.isSafeInteger(id)) {
        return id;
    }
    if (typeof id === 'string' && id.length > 0 && id.length <= 128) {
        return id;
    }
    return undefined;
};
const getOwnDiagnosticValue = (value, key)=>{
    if (typeof value !== 'object' || value === null || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    try {
        return Object.getOwnPropertyDescriptor(value, key)?.value;
    } catch  {
        return undefined;
    }
};
const getPlatformHostNumericVersion = (value)=>{
    if (typeof value === 'string' && value.length <= 19 && PLATFORM_HOST_NUMERIC_VERSION.exec(value)?.[0] === value) {
        return value;
    }
    return undefined;
};
const getPlatformHostErrorCode = (error)=>{
    const code = getOwnDiagnosticValue(error, 'code');
    if (typeof code === 'string' && PLATFORM_HOST_SAFE_ERROR_CODES.has(code)) {
        return code;
    }
    return 'UNKNOWN';
};
const getPlatformHostExitCode = (code)=>{
    if (typeof code !== 'number' || !Number.isInteger(code)) {
        return undefined;
    }
    if (code < -0x80000000 || code > 0xffffffff) {
        return undefined;
    }
    return code;
};
const getPlatformHostExitSignal = (signal)=>{
    if (typeof signal !== 'string') {
        return undefined;
    }
    if (PLATFORM_HOST_SAFE_EXIT_SIGNALS.has(signal)) {
        return signal;
    }
    return 'UNKNOWN';
};

;

export { boundedCounter, copyFrameContext, getJsonCharacter, getPlatformHostRuntimeJsonStructure, getPlatformHostRuntimeJsonParseContext, getPlatformHostRuntimeMethod, getPlatformHostRuntimeMessageContext, getPlatformHostRuntimeErrorClass, getPlatformHostRuntimeRequestId, getOwnDiagnosticValue, getPlatformHostNumericVersion, getPlatformHostErrorCode, getPlatformHostExitCode, getPlatformHostExitSignal };
