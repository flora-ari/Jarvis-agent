import * as external_node_util_ from 'node:util';
import * as __wp_7030 from 'node:net';



const nativeStackGetter = Object.getOwnPropertyDescriptor(new Error(), 'stack')?.get;
const initialStackFormatter = Object.getOwnPropertyDescriptor(Error, 'prepareStackTrace');
const ownValue = (value, key)=>{
    try {
        if (value !== null && typeof value === 'object' && !external_node_util_.types.isProxy(value)) {
            return Object.getOwnPropertyDescriptor(value, key)?.value;
        }
    } catch  {
    // Proxies and accessors must not turn diagnosis into another failure.
    }
    return undefined;
};
const nativeErrorPrototypes = (value)=>{
    if (!external_node_util_.types.isNativeError(value)) {
        return undefined;
    }
    const prototypes = [];
    let prototype = Object.getPrototypeOf(value);
    while(prototype !== null && prototypes.length < 5){
        if (external_node_util_.types.isProxy(prototype)) {
            return undefined;
        }
        prototypes.push(prototype);
        prototype = Object.getPrototypeOf(prototype);
    }
    if (prototype !== null) {
        return undefined;
    }
    return prototypes;
};
const safeErrorStack = (error, prototypes)=>{
    const stack = ownValue(error, 'stack');
    if (typeof stack === 'string' || !nativeStackGetter || !prototypes) {
        return stack;
    }
    try {
        const descriptor = Object.getOwnPropertyDescriptor(error, 'stack');
        const formatter = Object.getOwnPropertyDescriptor(Error, 'prepareStackTrace');
        if (descriptor?.get !== nativeStackGetter || initialStackFormatter !== undefined && !('value' in initialStackFormatter) || formatter !== undefined && !('value' in formatter) || formatter?.value !== initialStackFormatter?.value) {
            return undefined;
        }
        for (const key of [
            'name',
            'message'
        ]){
            for (const owner of [
                error,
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
        // Only materialize the same-realm native stack with its unchanged initial formatter.
        // Never replace Error.prepareStackTrace or invoke exception-defined accessors.
        return nativeStackGetter.call(error);
    } catch  {
        return undefined;
    }
};

// EXTERNAL MODULE: external "node:net"
var external_node_net_ = __wp_7030;
;

export { nativeStackGetter, initialStackFormatter, ownValue, nativeErrorPrototypes, safeErrorStack, external_node_net_ };
