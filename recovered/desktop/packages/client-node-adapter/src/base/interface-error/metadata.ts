import { isInterfaceErrorInstance } from './utils';
import { interface_error_InterfaceError } from './index';
import { ERROR_TYPES } from './consts';





/** Read only owner-assigned local metadata; never evaluate arbitrary exception getters. */ const readErrorType = (error)=>{
    let current = error;
    const visited = new Set();
    for(let depth = 0; depth < 8; depth += 1){
        if (current === null || typeof current !== 'object' || visited.has(current)) {
            return undefined;
        }
        visited.add(current);
        try {
            if (isInterfaceErrorInstance(current, interface_error_InterfaceError.prototype)) {
                const type = Object.getOwnPropertyDescriptor(current, 'type')?.value;
                if (typeof type === 'string' && ERROR_TYPES.has(type)) {
                    return type;
                }
            }
            current = Object.getOwnPropertyDescriptor(current, 'cause')?.value;
        } catch  {
            return undefined;
        }
    }
    return undefined;
};

;

export { readErrorType };
