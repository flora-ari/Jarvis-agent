import { isCredentialKeyStoreNativeBinding } from './utils';
import { DesktopAssets } from '../../../assets/index';
import * as external_node_module_namespaceObject from 'node:module';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class DesktopCredentialKeyStoreNativeBinding {
    resolve() {
        if (this.binding) {
            return this.binding;
        }
        const path = this.assets.credentialKeyStorePath;
        const requireNativeBinding = (0,external_node_module_namespaceObject.createRequire)(path);
        const binding = requireNativeBinding(path);
        if (!isCredentialKeyStoreNativeBinding(binding)) {
            throw new Error(`Invalid macOS credential key store binding: ${path}`);
        }
        this.binding = binding;
        return binding;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], DesktopCredentialKeyStoreNativeBinding.prototype, "assets", void 0);
DesktopCredentialKeyStoreNativeBinding = __decorate([
    injectable()
], DesktopCredentialKeyStoreNativeBinding);

;

export { DesktopCredentialKeyStoreNativeBinding };
