import * as external_node_util_ from 'node:util';



const credentialStorageBackend = (value)=>{
    if (value === 'gnome_libsecret' || value === 'kwallet' || value === 'kwallet5' || value === 'kwallet6' || value === 'basic_text') {
        return value;
    }
    return 'unknown';
};
const environmentPresent = (name)=>{
    const descriptor = Object.getOwnPropertyDescriptor(process.env, name);
    return descriptor !== undefined && typeof descriptor.value === 'string' && descriptor.value !== '';
};
/** Local evidence only. Public error code, type, cause and toJSON remain untouched. */ const withCredentialStorageDiagnostic = (error, diagnostic)=>{
    try {
        if (error === null || typeof error !== 'object' && typeof error !== 'function' || external_node_util_.types.isProxy(error) || diagnostic === null || typeof diagnostic !== 'object' || external_node_util_.types.isProxy(diagnostic) || Array.isArray(diagnostic) || Object.getOwnPropertyDescriptor(error, 'startupStorageOperation') !== undefined) {
            return error;
        }
        const data = (key)=>{
            const descriptor = Object.getOwnPropertyDescriptor(diagnostic, key);
            return descriptor && 'value' in descriptor ? descriptor.value : undefined;
        };
        const provider = data('provider');
        const operation = data('operation');
        const outcome = data('outcome');
        if (typeof provider !== 'string' || ![
            'safe_storage',
            'credential_key_store'
        ].includes(provider) || typeof operation !== 'string' || ![
            'encryption_available',
            'backend_select',
            'encrypt',
            'decrypt',
            'key_available',
            'key_read',
            'key_write',
            'key_validate'
        ].includes(operation) || typeof outcome !== 'string' || ![
            'unavailable',
            'unsafe_backend',
            'threw',
            'invalid_key'
        ].includes(outcome)) {
            return error;
        }
        const properties = {
            startupPhase: {
                value: 'credential_storage'
            },
            startupStorageProvider: {
                value: provider
            },
            startupStorageOperation: {
                value: operation
            },
            startupStorageOutcome: {
                value: outcome
            },
            startupStorageBackend: {
                value: process.platform === 'linux' ? credentialStorageBackend(data('backend')) : 'not_linux'
            }
        };
        const encryptionAvailable = data('encryptionAvailable');
        if (typeof encryptionAvailable === 'boolean') {
            properties.startupStorageEncryptionAvailable = {
                value: encryptionAvailable
            };
        }
        if (process.platform === 'linux' && !external_node_util_.types.isProxy(process.env)) {
            try {
                properties.startupStorageSessionBusPresent = {
                    value: environmentPresent('DBUS_SESSION_BUS_ADDRESS')
                };
                properties.startupStorageRuntimeDirectoryPresent = {
                    value: environmentPresent('XDG_RUNTIME_DIR')
                };
                properties.startupStorageDisplayPresent = {
                    value: environmentPresent('DISPLAY') || environmentPresent('WAYLAND_DISPLAY')
                };
            } catch  {
            // An unavailable environment probe must not hide the original storage operation.
            }
        }
        Object.defineProperties(error, properties);
    } catch  {
    // Frozen, exotic or proxy errors must still be thrown with their original semantics.
    }
    return error;
};

;

export { credentialStorageBackend, environmentPresent, withCredentialStorageDiagnostic };
