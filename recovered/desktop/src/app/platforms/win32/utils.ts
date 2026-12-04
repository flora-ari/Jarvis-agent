import { WINDOWS_PLATFORM_HOST_ENVIRONMENT_KEYS } from './consts';
import { PLATFORM_HOST_RESOURCE_NAME } from './consts';
import { ContextedError } from '../../../../packages/utils/src/error';
import * as external_node_util_ from 'node:util';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';







const MAXIMUM_HOST_ENVIRONMENT_VALUE_LENGTH = 32767;
const fileFailureState = (cause)=>{
    try {
        if (typeof cause === 'object' && cause !== null && !external_node_util_.types.isProxy(cause)) {
            return Object.getOwnPropertyDescriptor(cause, 'code')?.value === 'ENOENT' ? 'missing' : 'unavailable';
        }
    } catch  {
    // Optional classification must preserve the original filesystem failure.
    }
    return 'unavailable';
};
const win32_utils_assertNonEmpty = (value, name)=>{
    if (value.trim().length === 0) {
        throw new TypeError(`${name} must not be empty`);
    }
    return value;
};
const assertHostEnvironmentValue = (value, name)=>{
    win32_utils_assertNonEmpty(value, name);
    if (value.length > MAXIMUM_HOST_ENVIRONMENT_VALUE_LENGTH) {
        throw new TypeError(`${name} is too long`);
    }
    if (value.includes('\0')) {
        throw new TypeError(`${name} must not contain null characters`);
    }
    return value;
};
const resolveEnvironmentValue = (environment, expectedKey)=>{
    const normalizedKey = expectedKey.toLowerCase();
    for (const [key, value] of Object.entries(environment)){
        if (key.toLowerCase() !== normalizedKey || value === undefined) {
            continue;
        }
        if (value.trim().length === 0) {
            return undefined;
        }
        return assertHostEnvironmentValue(value, expectedKey);
    }
    return undefined;
};
const resolveWindowsPlatformHostRuntimeIdentifier = (architecture)=>{
    if (architecture === 'arm64') {
        return 'win-arm64';
    }
    if (architecture === 'x64') {
        return 'win-x64';
    }
    throw new Error(`Unsupported Windows platform host architecture: ${architecture}`);
};
const createWindowsPlatformHostEnvironment = ({ homeRoot, desktopRoot, documentsRoot, downloadsRoot, sourceEnvironment = process.env, stateDirectory })=>{
    const environment = {};
    for (const key of WINDOWS_PLATFORM_HOST_ENVIRONMENT_KEYS){
        const value = resolveEnvironmentValue(sourceEnvironment, key);
        if (value) {
            environment[key] = value;
        }
    }
    return {
        ...environment,
        TODAY_HOME_ROOT: assertHostEnvironmentValue(homeRoot, 'TODAY_HOME_ROOT'),
        ...desktopRoot === undefined ? {
            TODAY_DESKTOP_UNAVAILABLE: '1'
        } : {
            TODAY_DESKTOP_ROOT: assertHostEnvironmentValue(desktopRoot, 'TODAY_DESKTOP_ROOT')
        },
        ...documentsRoot === undefined ? {
            TODAY_DOCUMENTS_UNAVAILABLE: '1'
        } : {
            TODAY_DOCUMENTS_ROOT: assertHostEnvironmentValue(documentsRoot, 'TODAY_DOCUMENTS_ROOT')
        },
        ...downloadsRoot === undefined ? {
            TODAY_DOWNLOADS_UNAVAILABLE: '1'
        } : {
            TODAY_DOWNLOADS_ROOT: assertHostEnvironmentValue(downloadsRoot, 'TODAY_DOWNLOADS_ROOT')
        },
        TODAY_PLATFORM_STATE_DIR: assertHostEnvironmentValue(stateDirectory, 'TODAY_PLATFORM_STATE_DIR')
    };
};
const resolvePlatformHostPath = ({ appPath, architecture = process.arch, environment = process.env, isPackaged, resourcesPath })=>{
    if (!isPackaged) {
        const configuredPath = environment['TODAY_WINDOWS_PLATFORM_HOST_PATH']?.trim();
        if (configuredPath) {
            return configuredPath;
        }
    }
    if (isPackaged) {
        return (0,external_node_path_.join)(resourcesPath, 'tools', 'windows', PLATFORM_HOST_RESOURCE_NAME);
    }
    const runtimeIdentifier = resolveWindowsPlatformHostRuntimeIdentifier(architecture);
    return (0,external_node_path_.join)(appPath, 'dist', 'native', 'windows', runtimeIdentifier, PLATFORM_HOST_RESOURCE_NAME);
};
const assertPlatformHostExecutable = (binaryPath, { checkAccess = external_node_fs_namespaceObject.accessSync, readStats = external_node_fs_namespaceObject.statSync } = {})=>{
    const resolvedBinaryPath = win32_utils_assertNonEmpty(binaryPath, 'binaryPath');
    let stats;
    try {
        stats = readStats(resolvedBinaryPath);
    } catch (cause) {
        throw new ContextedError('Windows platform host is unavailable.', {
            startupPhase: 'native_prepare',
            startupOperation: 'verify_host',
            startupResourceKind: 'platform_host',
            startupResourceOperation: 'stat',
            startupResourceState: fileFailureState(cause)
        }, {
            cause
        });
    }
    if (!stats.isFile()) {
        throw new ContextedError('Windows platform host is unavailable.', {
            startupPhase: 'native_prepare',
            startupOperation: 'verify_host',
            startupResourceKind: 'platform_host',
            startupResourceOperation: 'validate_file',
            startupResourceState: 'not_file'
        }, {
            cause: new Error('path is not a regular file')
        });
    }
    try {
        checkAccess(resolvedBinaryPath, external_node_fs_namespaceObject.constants.R_OK);
    } catch (cause) {
        throw new ContextedError('Windows platform host is unavailable.', {
            startupPhase: 'native_prepare',
            startupOperation: 'verify_host',
            startupResourceKind: 'platform_host',
            startupResourceOperation: 'read_access',
            startupResourceState: fileFailureState(cause)
        }, {
            cause
        });
    }
};

;

export { MAXIMUM_HOST_ENVIRONMENT_VALUE_LENGTH, fileFailureState, win32_utils_assertNonEmpty, assertHostEnvironmentValue, resolveEnvironmentValue, resolveWindowsPlatformHostRuntimeIdentifier, createWindowsPlatformHostEnvironment, resolvePlatformHostPath, assertPlatformHostExecutable };
