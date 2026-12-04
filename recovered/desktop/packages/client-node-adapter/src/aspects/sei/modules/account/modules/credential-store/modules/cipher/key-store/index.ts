import { isValidKeyStoreKey } from './utils';
import { withCredentialStorageDiagnostic } from '../diagnostics';
import { interface_error_InterfaceError } from '../../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../platform-interface/contract/base';
import { generateKeyStoreKey } from './utils';
import { encryptWithKeyStoreKey } from './utils';
import { decryptWithKeyStoreKey } from './utils';
import { STORAGE_UNAVAILABLE_MESSAGE } from '../../../consts';
import { CLIENT_NODE_CREDENTIAL_KEY_STORE } from '../../../../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';











class KeyStoreCredentialCipher {
    /** 宿主未注入或本进程无权使用保管箱时为 false；探测本身失败视为系统故障并抛错。 */ isAvailable() {
        const keyStore = this.keyStore;
        if (!keyStore) {
            return false;
        }
        try {
            return keyStore.isAvailable();
        } catch (error) {
            throw this.unavailable('key_available', 'threw', error);
        }
    }
    assertAvailable() {
        if (this.key) {
            return;
        }
        if (!this.isAvailable()) {
            throw this.unavailable('key_available', 'unavailable');
        }
        const keyStore = this.keyStore;
        if (!keyStore) {
            throw this.unavailable('key_available', 'unavailable');
        }
        let stored;
        try {
            stored = keyStore.read();
        } catch (error) {
            throw this.unavailable('key_read', 'threw', error);
        }
        if (stored !== null) {
            if (!isValidKeyStoreKey(stored)) {
                // 长度不对的密钥无法解开任何已有载荷；不静默覆盖，交给宿主排查。
                throw withCredentialStorageDiagnostic(interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The stored credential key is invalid.'), {
                    provider: 'credential_key_store',
                    operation: 'key_validate',
                    outcome: 'invalid_key'
                });
            }
            this.key = Buffer.from(stored);
            return;
        }
        const generated = generateKeyStoreKey();
        try {
            keyStore.write(generated);
        } catch (error) {
            throw this.unavailable('key_write', 'threw', error);
        }
        this.key = generated;
    }
    encrypt(plainText) {
        try {
            return encryptWithKeyStoreKey(this.requireKey(), plainText);
        } catch (error) {
            throw withCredentialStorageDiagnostic(error, {
                provider: 'credential_key_store',
                operation: 'encrypt',
                outcome: 'threw'
            });
        }
    }
    decrypt(payload) {
        try {
            return decryptWithKeyStoreKey(this.requireKey(), payload);
        } catch (error) {
            throw withCredentialStorageDiagnostic(error, {
                provider: 'credential_key_store',
                operation: 'decrypt',
                outcome: 'threw'
            });
        }
    }
    requireKey() {
        const key = this.key;
        if (!key) {
            throw withCredentialStorageDiagnostic(interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The credential key store cipher was used before it was prepared.'), {
                provider: 'credential_key_store',
                operation: 'key_available',
                outcome: 'unavailable'
            });
        }
        return key;
    }
    unavailable(operation, outcome, cause) {
        return withCredentialStorageDiagnostic(interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
            type: 'secure_storage_unavailable',
            ...cause === undefined ? {} : {
                cause
            }
        }), {
            provider: 'credential_key_store',
            operation,
            outcome
        });
    }
    constructor(){
        this.kind = 'key-store';
    }
}
__decorate([
    inject(CLIENT_NODE_CREDENTIAL_KEY_STORE),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeCredentialKeyStore === "undefined" ? Object : ClientNodeCredentialKeyStore)
], KeyStoreCredentialCipher.prototype, "keyStore", void 0);
KeyStoreCredentialCipher = __decorate([
    injectable()
], KeyStoreCredentialCipher);

;

export { KeyStoreCredentialCipher };
