import { isLinuxPlaintextPayload } from '../cipher/linux-plaintext/utils';
import { isKeyStorePayload } from '../cipher/key-store/utils';
import { isStoredAccountRecord } from './utils';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { MAX_CREDENTIAL_BYTES } from '../../consts';
import { isPersistedHead } from './utils';
import { isPersistedSlot } from './utils';
import { readErrorType } from '../../../../../../../../base/interface-error/metadata';
import { KeyStoreCredentialCipher } from '../cipher/key-store/index';
import { SafeStorageCredentialCipher } from '../cipher/safe-storage/index';
import { LinuxPlaintextCredentialCipher } from '../cipher/linux-plaintext/index';
import { AdapterLogger } from '../../../../../../../../base/logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















class AccountCredentialCodec {
    assertAvailable() {
        this.resolvePrimaryCipher().assertAvailable();
    }
    usesLinuxPlaintext() {
        return process.platform === 'linux' && this.resolvePrimaryCipher().kind === 'linux-plaintext';
    }
    /** 本进程是否具备解开该载荷所需的 cipher；只探测，不抛系统故障。 */ canDecode(encrypted) {
        try {
            this.resolveDecryptionCipher(encrypted);
            return true;
        } catch  {
            return false;
        }
    }
    /** Unavailable legacy encryption is preserved until an explicit new login replaces it. */ shouldDeferEncryptedRead(payload) {
        if (process.platform !== 'linux' || isLinuxPlaintextPayload(payload)) {
            return false;
        }
        if (this.resolvePrimaryCipher().kind !== 'linux-plaintext' || this.canDecode(payload)) {
            return false;
        }
        this.logMode('encrypted_restore=deferred');
        return true;
    }
    /** Successful reads move to the current mode, including re-encryption after Linux recovery. */ requiresMigration(encrypted) {
        const kind = this.resolvePrimaryCipher().kind;
        if (isLinuxPlaintextPayload(encrypted)) {
            return kind !== 'linux-plaintext';
        }
        if (isKeyStorePayload(encrypted)) {
            return kind !== 'key-store';
        }
        return kind !== 'safe-storage';
    }
    encode(record, generation, slotIndex) {
        if (!isStoredAccountRecord(record)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'Refusing to persist an invalid account credential record.');
        }
        const slot = {
            formatVersion: (/* inlined export .CREDENTIAL_VERSION */1),
            generation,
            record
        };
        const head = {
            formatVersion: (/* inlined export .CREDENTIAL_VERSION */1),
            state: 'signed-in',
            slotIndex,
            generation
        };
        // 调用方（store 的串行 persist）已经 assertAvailable，这里不再重复探测系统安全存储。
        let cipher = this.resolvePrimaryCipher();
        let encoded;
        try {
            encoded = this.encodeWithCipher(slot, head, cipher);
        } catch (error) {
            if (cipher.kind !== 'safe-storage') {
                throw error;
            }
            cipher = this.useLinuxPlaintext(error);
            // Retry both pieces before the first disk write; never commit mixed storage modes.
            encoded = this.encodeWithCipher(slot, head, cipher);
        }
        if (!this.isPayloadValid(encoded.slot) || !this.isPayloadValid(encoded.head)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The encrypted account credential payload has an invalid size.');
        }
        return encoded;
    }
    decodeHead(encrypted) {
        if (!this.isPayloadValid(encrypted)) {
            return null;
        }
        const cipher = this.resolveDecryptionCipher(encrypted);
        try {
            const decrypted = cipher.decrypt(encrypted);
            if (Buffer.byteLength(decrypted, 'utf8') > MAX_CREDENTIAL_BYTES) {
                return null;
            }
            const parsed = JSON.parse(decrypted);
            if (!isPersistedHead(parsed)) {
                return null;
            }
            return parsed;
        } catch  {
            return null;
        }
    }
    decodeSlot(encrypted, index) {
        if (!this.isPayloadValid(encrypted)) {
            return null;
        }
        const cipher = this.resolveDecryptionCipher(encrypted);
        try {
            const decrypted = cipher.decrypt(encrypted);
            if (Buffer.byteLength(decrypted, 'utf8') > MAX_CREDENTIAL_BYTES) {
                return null;
            }
            const parsed = JSON.parse(decrypted);
            if (!isPersistedSlot(parsed)) {
                return null;
            }
            return {
                index,
                generation: parsed.generation,
                record: parsed.record
            };
        } catch  {
            return null;
        }
    }
    encodeWithCipher(slot, head, cipher) {
        const encodedSlot = cipher.encrypt(JSON.stringify(slot));
        const encodedHead = cipher.encrypt(JSON.stringify(head));
        return {
            slot: encodedSlot,
            head: encodedHead
        };
    }
    /** Prefer secure storage. Only Linux may select explicit plaintext after a typed failure. */ resolvePrimaryCipher() {
        if (this.primaryCipher) {
            return this.primaryCipher;
        }
        if (this.keyStoreCipher.isAvailable()) {
            this.primaryCipher = this.keyStoreCipher;
            return this.primaryCipher;
        }
        try {
            this.safeStorageCipher.assertAvailable();
        } catch (error) {
            return this.useLinuxPlaintext(error);
        }
        this.primaryCipher = this.safeStorageCipher;
        this.logMode('mode=safe_storage');
        return this.primaryCipher;
    }
    /**
   * 读取路径按载荷格式选择 cipher，并在此完成准备：所需系统安全存储不可用时抛出
   * 类型化的 Unavailable，而不是把它当成载荷损坏返回 null（那会触发清空凭据）。
   */ resolveDecryptionCipher(encrypted) {
        let cipher;
        if (isLinuxPlaintextPayload(encrypted)) {
            cipher = this.linuxPlaintextCipher;
        } else if (isKeyStorePayload(encrypted)) {
            cipher = this.keyStoreCipher;
        } else {
            cipher = this.safeStorageCipher;
        }
        cipher.assertAvailable();
        return cipher;
    }
    useLinuxPlaintext(error) {
        const provider = error instanceof Error ? Object.getOwnPropertyDescriptor(error, 'startupStorageProvider')?.value : undefined;
        const operation = error instanceof Error ? Object.getOwnPropertyDescriptor(error, 'startupStorageOperation')?.value : undefined;
        if (process.platform !== 'linux' || !(error instanceof interface_error_InterfaceError) || error.code !== base_InterfaceErrorCode.Unavailable || readErrorType(error) !== 'secure_storage_unavailable' || provider !== 'safe_storage' || ![
            'encryption_available',
            'backend_select',
            'encrypt'
        ].includes(operation)) {
            throw error;
        }
        this.linuxPlaintextCipher.assertAvailable();
        this.primaryCipher = this.linuxPlaintextCipher;
        this.logMode(`mode=linux_plaintext; reason=${operation}`);
        return this.primaryCipher;
    }
    logMode(message) {
        try {
            this.logger.warn('account.credential-store', message);
        } catch  {
        // Mode evidence cannot change credential availability or persistence.
        }
    }
    isPayloadValid(payload) {
        if (payload.length === 0) {
            return false;
        }
        return payload.length <= MAX_CREDENTIAL_BYTES;
    }
}
__decorate([
    inject(KeyStoreCredentialCipher),
    __metadata("design:type", typeof KeyStoreCredentialCipher === "undefined" ? Object : KeyStoreCredentialCipher)
], AccountCredentialCodec.prototype, "keyStoreCipher", void 0);
__decorate([
    inject(SafeStorageCredentialCipher),
    __metadata("design:type", typeof SafeStorageCredentialCipher === "undefined" ? Object : SafeStorageCredentialCipher)
], AccountCredentialCodec.prototype, "safeStorageCipher", void 0);
__decorate([
    inject(LinuxPlaintextCredentialCipher),
    __metadata("design:type", typeof LinuxPlaintextCredentialCipher === "undefined" ? Object : LinuxPlaintextCredentialCipher)
], AccountCredentialCodec.prototype, "linuxPlaintextCipher", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], AccountCredentialCodec.prototype, "logger", void 0);
AccountCredentialCodec = __decorate([
    injectable()
], AccountCredentialCodec);

;

export { AccountCredentialCodec };
