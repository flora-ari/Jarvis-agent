import * as external_node_util_ from 'node:util';
import * as external_node_path_ from 'node:path';




/** Do not execute accessors while projecting optional diagnostics. */ const utils_ownValue = (value, key)=>{
    try {
        if (!value || typeof value !== 'object' || external_node_util_.types.isProxy(value) || Array.isArray(value)) {
            return undefined;
        }
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (descriptor && Object.hasOwn(descriptor, 'value')) {
            return descriptor.value;
        }
    } catch  {
    // Revoked proxies and untrusted diagnostic objects are ignored.
    }
    return undefined;
};
const isTerminalOutcome = (outcome)=>{
    return [
        'initialized',
        'spawn_failed',
        'initialization_failed',
        'interrupted'
    ].includes(outcome);
};
const utils_installationLocation = (path)=>{
    const normalized = external_node_path_.win32.normalize(path).toLowerCase();
    if (normalized.startsWith('\\\\')) {
        return 'network';
    }
    const segments = normalized.split('\\');
    if (segments.includes('versions')) {
        return 'versions';
    }
    if (segments.some((segment)=>segment === 'program files' || segment === 'program files (x86)')) {
        return 'program_files';
    }
    if (segments.includes('downloads')) {
        return 'downloads';
    }
    if (segments.includes('temp') || segments.includes('tmp')) {
        return 'temp';
    }
    if (segments.includes('users')) {
        return 'user_profile';
    }
    return 'other';
};
const transportProjection = (snapshot)=>{
    const fallback = utils_ownValue(snapshot, 'nativeHostMonitorSpawnFallback');
    const probe = utils_ownValue(fallback, 'probe');
    const values = {
        transport: snapshot,
        monitorSha256: utils_ownValue(probe, 'nativeHostSpawnProbeSha256'),
        hostSha256: utils_ownValue(snapshot, 'nativeHostSpawnProbeSha256')
    };
    const result = {};
    for (const [key, value] of Object.entries(values)){
        if (value !== undefined) {
            result[key] = value;
        }
    }
    const processId = utils_ownValue(snapshot, 'nativeHostObservedProcessId');
    if (typeof processId === 'number' && processId > 0 || utils_ownValue(snapshot, 'nativeHostSpawnState') === 'spawned') {
        result.hostProcessObserved = true;
    }
    const code = utils_ownValue(snapshot, 'nativeHostErrorCode');
    const errno = utils_ownValue(snapshot, 'nativeHostSpawnErrno');
    const syscall = utils_ownValue(snapshot, 'nativeHostSpawnSyscall');
    if (code !== undefined || errno !== undefined || syscall !== undefined) {
        result.hostError = {
            code,
            errno,
            syscall
        };
    }
    return result;
};

;

export { utils_ownValue, isTerminalOutcome, utils_installationLocation, transportProjection };
