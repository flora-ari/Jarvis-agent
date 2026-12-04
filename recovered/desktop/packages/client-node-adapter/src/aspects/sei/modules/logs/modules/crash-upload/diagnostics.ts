import { CrashQueueFailure } from './queue-type';
import { CrashUploadFailure } from './type';




const systemCodes = new Set([
    'EACCES',
    'EPERM',
    'ENOSPC',
    'EROFS',
    'ENOENT',
    'EIO',
    'EMFILE',
    'ECONNRESET',
    'ECONNREFUSED',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ETIMEDOUT',
    'ENETUNREACH',
    'EHOSTUNREACH',
    'EPIPE',
    'ERR_TLS_CERT_ALTNAME_INVALID',
    'CERT_HAS_EXPIRED',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_SOCKET'
]);
/** Queue validation reports only fixed checkpoints, never persisted contents or paths. */ const crashQueueReadFailureDiagnostic = (failure)=>{
    if (failure === null || typeof failure !== 'object') {
        return {};
    }
    const result = {};
    try {
        const stage = Object.getOwnPropertyDescriptor(failure, 'stage')?.value;
        const reason = Object.getOwnPropertyDescriptor(failure, 'reason')?.value;
        const systemCode = Object.getOwnPropertyDescriptor(failure, 'systemCode')?.value;
        if (typeof stage === 'string' && [
            'owned_directories',
            'record_directory',
            'record_metadata',
            'launch_source',
            'native_source'
        ].includes(stage) && typeof reason === 'string' && [
            'unsafe_type',
            'metadata_too_large',
            'invalid_json',
            'invalid_metadata',
            'invalid_source',
            'read_failed'
        ].includes(reason)) {
            result.upload_queue_read_stage = stage;
            result.upload_queue_read_reason = reason;
            if (reason === 'read_failed' && typeof systemCode === 'string' && systemCodes.has(systemCode)) {
                result.upload_system_code = systemCode;
            }
        }
    } catch  {
    // An optional diagnostic object cannot replace the original queue rejection.
    }
    return result;
};
/** No messages, stack, URLs, paths or arbitrary remote error codes cross this boundary. */ const crashUploadFailureDiagnostic = (error)=>{
    const result = {
        upload_operation: 'queue',
        upload_failure_reason: 'unknown'
    };
    if (error instanceof CrashQueueFailure || error instanceof CrashUploadFailure) {
        result.upload_operation = error.operation;
        result.upload_failure_reason = error.reason;
        if (error instanceof CrashUploadFailure && error.httpStatus !== undefined) {
            result.upload_http_status = error.httpStatus;
        }
    }
    const seen = new Set();
    let current = error;
    for(let depth = 0; depth < 4 && current !== null && typeof current === 'object'; depth += 1){
        if (seen.has(current)) {
            break;
        }
        seen.add(current);
        try {
            const code = Object.getOwnPropertyDescriptor(current, 'code')?.value;
            if (typeof code === 'string' && systemCodes.has(code)) {
                result.upload_system_code = code;
                break;
            }
            current = Object.getOwnPropertyDescriptor(current, 'cause')?.value;
        } catch  {
            break;
        }
    }
    return result;
};

;

export { systemCodes, crashQueueReadFailureDiagnostic, crashUploadFailureDiagnostic };
