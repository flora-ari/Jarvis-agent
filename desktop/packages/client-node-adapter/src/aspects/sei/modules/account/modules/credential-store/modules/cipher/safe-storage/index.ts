import { credentialStorageBackend } from '../diagnostics';
import { SAFE_LINUX_BACKENDS } from '../../../consts';
import { withCredentialStorageDiagnostic } from '../diagnostics';
import { interface_error_InterfaceError } from '../../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../platform-interface/contract/base';
import { STORAGE_UNAVAILABLE_MESSAGE } from '../../../consts';
import * as external_electron_ from 'electron';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';









class SafeStorageCredentialCipher {
    assertAvailable() {
        if (this.prepared) {
            return;
        }
        this.probe();
        this.prepared = true;
    }
    probe() {
        let available = false;
        this.encryptionAvailable = undefined;
        try {
            available = external_electron_.safeStorage.isEncryptionAvailable();
        } catch (error) {
            this.observeFailureBackend();
            throw this.unavailable('encryption_available', 'threw', error);
        }
        this.encryptionAvailable = available;
        if (!available) {
            this.observeFailureBackend();
            throw this.unavailable('encryption_available', 'unavailable');
        }
        if (process.platform !== 'linux') {
            return;
        }
        let backend;
        this.backendObserved = true;
        this.backend = 'unknown';
        try {
            backend = external_electron_.safeStorage.getSelectedStorageBackend();
        } catch (error) {
            throw this.unavailable('backend_select', 'threw', error);
        }
        this.backend = credentialStorageBackend(backend);
        if (!SAFE_LINUX_BACKENDS.has(backend)) {
            throw this.unavailable('backend_select', 'unsafe_backend');
        }
    }
    encrypt(plainText) {
        try {
            return external_electron_.safeStorage.encryptString(plainText);
        } catch (error) {
            throw this.unavailable('encrypt', 'threw', error);
        }
    }
    decrypt(payload) {
        try {
            return external_electron_.safeStorage.decryptString(payload);
        } catch (error) {
            throw withCredentialStorageDiagnostic(error, {
                provider: 'safe_storage',
                operation: 'decrypt',
                outcome: 'threw',
                backend: this.backend,
                encryptionAvailable: this.encryptionAvailable
            });
        }
    }
    observeFailureBackend() {
        if (process.platform !== 'linux' || this.backendObserved) {
            return;
        }
        this.backendObserved = true;
        try {
            this.backend = credentialStorageBackend(external_electron_.safeStorage.getSelectedStorageBackend());
        } catch  {
        // Chromium caches this selection. A diagnostic read cannot replace the availability error.
        }
    }
    unavailable(operation, outcome, cause) {
        return withCredentialStorageDiagnostic(interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
            type: 'secure_storage_unavailable',
            ...cause === undefined ? {} : {
                cause
            }
        }), {
            provider: 'safe_storage',
            operation,
            outcome,
            backend: this.backend,
            encryptionAvailable: this.encryptionAvailable
        });
    }
    constructor(){
        this.kind = 'safe-storage';
        /** Chromium 在进程内缓存密钥获取结果，可用性不会在进程内变化，探测一次即可。 */ this.prepared = false;
        this.backendObserved = false;
    }
}
SafeStorageCredentialCipher = __decorate([
    injectable()
], SafeStorageCredentialCipher);

;

export { SafeStorageCredentialCipher };
