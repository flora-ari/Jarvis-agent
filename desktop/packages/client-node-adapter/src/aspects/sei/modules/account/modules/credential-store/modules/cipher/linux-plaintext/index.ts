import { interface_error_InterfaceError } from '../../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../platform-interface/contract/base';
import { STORAGE_UNAVAILABLE_MESSAGE } from '../../../consts';
import { LINUX_PLAINTEXT_PAYLOAD_MAGIC } from './consts';
import { isLinuxPlaintextPayload } from './utils';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';









class LinuxPlaintextCredentialCipher {
    assertAvailable() {
        if (process.platform !== 'linux') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, STORAGE_UNAVAILABLE_MESSAGE, {
                type: 'secure_storage_unavailable'
            });
        }
    }
    encrypt(plainText) {
        this.assertAvailable();
        return Buffer.concat([
            LINUX_PLAINTEXT_PAYLOAD_MAGIC,
            Buffer.from(plainText, 'utf8')
        ]);
    }
    decrypt(payload) {
        this.assertAvailable();
        if (!isLinuxPlaintextPayload(payload)) {
            throw new Error('The payload is not a Linux plaintext credential payload.');
        }
        return payload.subarray(LINUX_PLAINTEXT_PAYLOAD_MAGIC.length).toString('utf8');
    }
    constructor(){
        this.kind = 'linux-plaintext';
    }
}
LinuxPlaintextCredentialCipher = __decorate([
    injectable()
], LinuxPlaintextCredentialCipher);

;

export { LinuxPlaintextCredentialCipher };
