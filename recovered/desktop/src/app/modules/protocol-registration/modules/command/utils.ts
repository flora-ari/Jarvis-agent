import { base_InterfaceErrorCode } from '../../../../../../packages/platform-interface/contract/base';
import { ContextedError } from '../../../../../../packages/utils/src/error';
import * as external_node_util_ from 'node:util';





const phases = new Set([
    'protocol_capture',
    'protocol_register',
    'protocol_verify',
    'protocol_rollback',
    'protocol_journal_read',
    'protocol_journal_write',
    'protocol_journal_owner',
    'protocol_recovery'
]);
const utils_operations = new Set([
    'desktop_entry_read',
    'registry_query',
    'registry_export',
    'registry_import',
    'registry_add',
    'registry_delete',
    'xdg_mime_query',
    'xdg_mime_default',
    'update_desktop_database'
]);
const utils_codes = new Set([
    ...Object.values(base_InterfaceErrorCode),
    ...Array.from((0,external_node_util_.getSystemErrorMap)().values(), ([name])=>name),
    'ERR_CHILD_PROCESS_STDIO_MAXBUFFER',
    'ERR_INVALID_ARG_TYPE',
    'ERR_INVALID_ARG_VALUE'
]);
const utils_signals = new Set([
    'SIGABRT',
    'SIGBUS',
    'SIGFPE',
    'SIGILL',
    'SIGINT',
    'SIGKILL',
    'SIGSEGV',
    'SIGTERM',
    'SIGTRAP'
]);
const command_utils_ownValue = (value, key)=>{
    if (value === null || typeof value !== 'object' || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    return Object.getOwnPropertyDescriptor(value, key)?.value;
};
const diagnosticValue = (value, key)=>command_utils_ownValue(command_utils_ownValue(value, 'context'), key) ?? command_utils_ownValue(value, key);
class ProtocolRegistrationError extends ContextedError {
    constructor(message, context, options, system = {}){
        super(message, context, options);
        if (system.code !== undefined) {
            this.code = system.code;
        }
        if (system.errno !== undefined) {
            this.errno = system.errno;
        }
        if (system.signal !== undefined) {
            this.signal = system.signal;
        }
        if (system.killed !== undefined) {
            this.killed = system.killed;
        }
    }
}
/** execFile errors contain commands, arguments and output; retain only owned safe metadata. */ const createProtocolFailure = (error, message, phase, operation, timeoutMs, options)=>{
    const visited = new Set();
    const sanitize = (value, depth, text)=>{
        const code = diagnosticValue(value, 'code');
        const errno = diagnosticValue(value, 'errno');
        const signal = diagnosticValue(value, 'signal');
        const killed = diagnosticValue(value, 'killed');
        const result = diagnosticValue(value, 'startupResult');
        const sourcePhase = diagnosticValue(value, 'startupPhase');
        const sourceOperation = diagnosticValue(value, 'startupOperation');
        const safeOperation = utils_operations.has(sourceOperation) ? sourceOperation : operation;
        const context = {
            startupPhase: phases.has(sourcePhase) ? sourcePhase : phase,
            ...safeOperation === undefined ? {} : {
                startupOperation: safeOperation
            },
            ...timeoutMs === 10000 || diagnosticValue(value, 'startupTimeoutMs') === 10000 ? {
                startupTimeoutMs: 10000
            } : {},
            ...options?.result === 'invalid' || result === 'invalid' ? {
                startupResult: 'invalid'
            } : {}
        };
        visited.add(value);
        const sourceCause = depth === 0 && options?.cause !== undefined ? options.cause : command_utils_ownValue(value, 'cause');
        const cause = sourceCause !== undefined && depth < 2 && !visited.has(sourceCause) ? sanitize(sourceCause, depth + 1, 'The protocol operation failed.') : undefined;
        return new ProtocolRegistrationError(text, context, cause === undefined ? undefined : {
            cause
        }, {
            ...typeof code === 'string' && utils_codes.has(code) || typeof code === 'number' && Number.isSafeInteger(code) ? {
                code
            } : {},
            ...typeof errno === 'number' && Number.isSafeInteger(errno) ? {
                errno
            } : {},
            ...typeof signal === 'string' && utils_signals.has(signal) ? {
                signal
            } : {},
            ...typeof killed === 'boolean' ? {
                killed
            } : {}
        });
    };
    return sanitize(error, 0, message);
};

;

export { phases, utils_operations, utils_codes, utils_signals, command_utils_ownValue, diagnosticValue, ProtocolRegistrationError, createProtocolFailure };
