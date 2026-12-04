import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { readErrorType } from '../../../../../../base/interface-error/metadata';
import { startupErrorDiagnostic } from './diagnostics';





const interfaceErrorCodes = new Set(Object.values(base_InterfaceErrorCode));
const startupFailurePayload = (stage, error)=>{
    const payload = {
        stage,
        error_kind: readErrorType(error) ?? 'startup_failure'
    };
    // Do not serialize arbitrary exception text, properties, stacks or causes: they may contain
    // restored credentials or account identifiers. Only known interface codes are safe metadata.
    try {
        const code = error !== null && typeof error === 'object' ? Object.getOwnPropertyDescriptor(error, 'code')?.value : undefined;
        if (typeof code === 'string' && interfaceErrorCodes.has(code)) {
            payload.error_code = code;
        }
    } catch  {
    // Even a hostile thrown value must not interfere with the original launch rejection.
    }
    for (const [key, value] of Object.entries(startupErrorDiagnostic(error))){
        payload[`error_${key}`] = value;
    }
    return payload;
};

;

export { interfaceErrorCodes, startupFailurePayload };
