import { CREDENTIAL_KEY_SERVICE } from './consts';
import { CREDENTIAL_KEY_ACCOUNT } from './consts';
import { DesktopConfiguration } from '../configuration/index';
import { DesktopCredentialKeyStoreNativeBinding } from './modules/native-binding/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class DesktopCredentialKeyStore {
    isAvailable() {
        if (this.configuration.platform !== 'darwin') {
            return false;
        }
        return this.nativeBinding.resolve().isEntitled();
    }
    read() {
        return this.nativeBinding.resolve().read(CREDENTIAL_KEY_SERVICE, CREDENTIAL_KEY_ACCOUNT);
    }
    write(key) {
        this.nativeBinding.resolve().write(CREDENTIAL_KEY_SERVICE, CREDENTIAL_KEY_ACCOUNT, key);
    }
    remove() {
        this.nativeBinding.resolve().remove(CREDENTIAL_KEY_SERVICE, CREDENTIAL_KEY_ACCOUNT);
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopCredentialKeyStore.prototype, "configuration", void 0);
__decorate([
    inject(DesktopCredentialKeyStoreNativeBinding),
    __metadata("design:type", typeof DesktopCredentialKeyStoreNativeBinding === "undefined" ? Object : DesktopCredentialKeyStoreNativeBinding)
], DesktopCredentialKeyStore.prototype, "nativeBinding", void 0);
DesktopCredentialKeyStore = __decorate([
    injectable()
], DesktopCredentialKeyStore);

;

export { DesktopCredentialKeyStore };
