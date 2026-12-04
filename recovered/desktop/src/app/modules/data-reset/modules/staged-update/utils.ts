import { STAGED_UPDATE_ERROR_CODES } from './consts';
import { STAGED_UPDATE_SYSCALLS } from './consts';



const isStagedUpdateLog = (name)=>{
    return /^ShipIt_(?:stdout|stderr)\.log(?:\.\d+)?$/.test(name);
};
const stagedUpdateFailure = (stage, error)=>{
    if (error === null || typeof error !== 'object') {
        return {
            stage
        };
    }
    const code = Object.getOwnPropertyDescriptor(error, 'code')?.value;
    const syscall = Object.getOwnPropertyDescriptor(error, 'syscall')?.value;
    return {
        stage,
        ...typeof code === 'string' && STAGED_UPDATE_ERROR_CODES.has(code) ? {
            code
        } : {},
        ...typeof syscall === 'string' && STAGED_UPDATE_SYSCALLS.has(syscall) ? {
            syscall
        } : {}
    };
};

;

export { isStagedUpdateLog, stagedUpdateFailure };
