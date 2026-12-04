import { base_RuntimeEnvironment } from '../../../../../../../../packages/platform-interface/contract/base';
import { isString as lodash_es_isString, isObject as lodash_es_isObject, isBoolean as lodash_es_isBoolean, isObjectLike as lodash_es_isObjectLike, hasIn as lodash_es_hasIn } from 'lodash-es';




// Lodash also accepts boxed strings and booleans; IPC values must remain primitives.
const utils_isPrimitiveString = (value)=>lodash_es_isString(value) && !lodash_es_isObject(value);
const utils_isPrimitiveBoolean = (value)=>lodash_es_isBoolean(value) && !lodash_es_isObject(value);
const isFeatureOverrideEnvelope = (value)=>lodash_es_isObjectLike(value) && lodash_es_hasIn(value, 'featureId') && lodash_es_hasIn(value, 'value');
const parseDebugFeatureOverride = (value)=>{
    if (!isFeatureOverrideEnvelope(value) || !utils_isPrimitiveString(value.featureId)) {
        throw new Error('A feature identifier and value are required');
    }
    if (!utils_isPrimitiveBoolean(value.value)) {
        throw new Error('This feature does not expose a boolean debug control');
    }
    return {
        featureId: value.featureId,
        value: value.value
    };
};
const parseDebugNetworkInspectionEnabled = (value)=>{
    if (!utils_isPrimitiveBoolean(value)) {
        throw new Error('Node Network inspection state must be a boolean');
    }
    return value;
};
const parseDebugStagingServiceEnabled = (value)=>{
    if (!utils_isPrimitiveBoolean(value)) {
        throw new Error('Staging service state must be a boolean');
    }
    return value;
};
const parseDebugTrafficLane = (value)=>{
    if (!utils_isPrimitiveString(value)) {
        throw new Error('Traffic lane must be a string');
    }
    return value.trim() || null;
};
const toDesktopTarget = (platform)=>{
    if (platform === 'darwin') {
        return 'mac';
    }
    if (platform === 'win32') {
        return 'windows';
    }
    return 'linux';
};
const toAppEnvironment = (environment)=>{
    if (environment === base_RuntimeEnvironment.Development) {
        return 'dev';
    }
    if (environment === base_RuntimeEnvironment.Staging) {
        return 'staging';
    }
    return 'prod';
};
const toRuntimeEnvironment = (environment)=>{
    if (environment === 'dev') {
        return base_RuntimeEnvironment.Development;
    }
    if (environment === 'staging') {
        return base_RuntimeEnvironment.Staging;
    }
    return base_RuntimeEnvironment.Production;
};

;

export { utils_isPrimitiveString, utils_isPrimitiveBoolean, isFeatureOverrideEnvelope, parseDebugFeatureOverride, parseDebugNetworkInspectionEnabled, parseDebugStagingServiceEnabled, parseDebugTrafficLane, toDesktopTarget, toAppEnvironment, toRuntimeEnvironment };
