import { sanitizeRuntimeDiagnosticText } from '../runtime-diagnostics/utils';
import { takeRuntimeDiagnosticTextPrefix } from '../runtime-diagnostics/utils';
import { startupErrorDiagnostic } from '../startup-failure/diagnostics';
import { ownValue } from '../error-diagnostics/utils';
import { safeErrorStack } from '../error-diagnostics/utils';
import { nativeErrorPrototypes } from '../error-diagnostics/utils';
import * as external_node_net_ from 'node:net';






const CN_PHONE_PATTERN = /(?<![A-Z0-9])(?:(?:\+?86|0086)[ -]?)?1[3-9]\d{9}(?!\d)/giu;
const BRACKETED_IPV6_PATTERN = /\[[0-9A-F:.]+(?:%[A-Z0-9_.-]+)?\]/giu;
const IPV6_PATTERN = /(?<![\w:%])(?:[0-9A-F]*:){2,}[0-9A-F:.]*(?:%[A-Z0-9_.-]+)?(?![\w:%])/giu;
const IPV4_PATTERN = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])/gu;
const VERSION_PREFIX_PATTERN = /\b(?:(?:app|application|electron|node|chrome|chromium|runtime|dotnet|windows|os)[_ -]?version|version)\s*[:=]?\s*$/iu;
const SYSCALLS = new Set([
    'read',
    'readv',
    'write',
    'writev',
    'connect',
    'accept',
    'send',
    'sendto',
    'recv',
    'recvfrom',
    'listen',
    'bind',
    'shutdown',
    'open',
    'close',
    'stat',
    'lstat',
    'unlink',
    'spawn',
    'scandir',
    'mkdir',
    'rmdir',
    'rename',
    'access',
    'chmod',
    'readlink',
    'symlink',
    'truncate',
    'fsync',
    'fdatasync'
]);
const sanitizeUncaughtExceptionText = (value)=>{
    const sanitized = sanitizeRuntimeDiagnosticText(value);
    if (sanitized === undefined) {
        return undefined;
    }
    let message = sanitized.message.replaceAll(CN_PHONE_PATTERN, '[phone]');
    message = message.replaceAll(BRACKETED_IPV6_PATTERN, (candidate)=>(0,external_node_net_.isIP)(candidate.slice(1, -1)) === 6 ? '[ip]' : candidate);
    message = message.replaceAll(IPV6_PATTERN, (candidate)=>(0,external_node_net_.isIP)(candidate) === 6 ? '[ip]' : candidate);
    message = message.replaceAll(IPV4_PATTERN, (candidate, offset, input)=>{
        // Four-component versions can also be valid IPv4 strings. Preserve an
        // explicit version label; other dotted numeric candidates must pass isIP.
        const prefix = input.slice(Math.max(0, offset - 64), offset);
        return (0,external_node_net_.isIP)(candidate) === 4 && !VERSION_PREFIX_PATTERN.test(prefix) ? '[ip]' : candidate;
    });
    const bounded = takeRuntimeDiagnosticTextPrefix(message);
    return {
        message: bounded.message,
        truncated: sanitized.truncated || bounded.truncated
    };
};
/** Preserve useful frames and causes using the existing bounded runtime text sanitizer. */ const uncaughtExceptionDiagnostic = (error)=>{
    const result = {
        ...startupErrorDiagnostic(error)
    };
    const visited = new Set();
    const causes = [];
    let current = error;
    for(let depth = 0; depth < 4 && current !== undefined && !visited.has(current); depth += 1){
        visited.add(current);
        const detail = depth === 0 ? result : {
            ...startupErrorDiagnostic(current)
        };
        delete detail.causes;
        const syscall = ownValue(current, 'syscall');
        if (typeof syscall === 'string' && SYSCALLS.has(syscall)) {
            detail.syscall = syscall;
        }
        for (const key of [
            'message',
            'stack'
        ]){
            const value = key === 'stack' ? safeErrorStack(current, nativeErrorPrototypes(current)) : ownValue(current, key);
            if (typeof value !== 'string') {
                continue;
            }
            const sanitized = sanitizeUncaughtExceptionText(value);
            if (sanitized !== undefined) {
                detail[key] = sanitized.message;
                if (sanitized.truncated) {
                    detail[`${key}_truncated`] = true;
                }
            }
        }
        if (depth > 0 && Object.keys(detail).length > 0) {
            causes.push(detail);
        }
        current = ownValue(current, 'cause');
    }
    if (causes.length > 0) {
        result.causes = causes;
    }
    return result;
};

;

export { CN_PHONE_PATTERN, BRACKETED_IPV6_PATTERN, IPV6_PATTERN, IPV4_PATTERN, VERSION_PREFIX_PATTERN, SYSCALLS, sanitizeUncaughtExceptionText, uncaughtExceptionDiagnostic };
