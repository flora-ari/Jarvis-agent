import { PreferenceShellItem } from '../base/preference/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { DesktopLoginItemHost } from './modules/host/index';
import { PREFERENCE_SHELL_ITEM } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';











class OpenAtLoginPreference extends PreferenceShellItem {
    get available() {
        return this.supported;
    }
    get writable() {
        return this.available;
    }
    async refresh() {
        await this.initialize();
        await this.serialize(async ()=>{
            const previousAvailability = this.available;
            const previousValue = this.value;
            const enabled = await this.loadValue();
            this.updateCurrentValue(enabled);
            if (previousAvailability !== this.available && previousValue === enabled) {
                this.publishCurrentInfo();
            }
        });
    }
    async setPreferenceValue(value) {
        await this.initialize();
        await this.serialize(async ()=>{
            if (typeof value !== 'boolean') {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The open-at-login preference must be a boolean.');
            }
            await this.prepareValueUpdate();
            this.host.set(value);
            // Report the effective value, including macOS approval and Windows policy.
            const enabled = this.host.read({
                migrateLegacy: false
            });
            this.updateCurrentValue(enabled);
        });
    }
    async loadValue() {
        try {
            this.supported = this.host.isSupported();
            if (!this.supported) {
                return false;
            }
            return this.host.read();
        } catch  {
            // A platform query must not block the other preferences or application boot.
            this.supported = false;
            return false;
        }
    }
    async serialize(operation) {
        const previous = this.transaction;
        let release = ()=>undefined;
        this.transaction = new Promise((resolve)=>{
            release = resolve;
        });
        try {
            await previous;
            await operation();
        } finally{
            release();
        }
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .WellKnownPreferenceId.DesktopOpenAtLogin */"desktop.open-at-login"), this.debugOnly = false, this.supported = false, this.transaction = Promise.resolve();
    }
}
__decorate([
    inject(DesktopLoginItemHost),
    __metadata("design:type", typeof DesktopLoginItemHost === "undefined" ? Object : DesktopLoginItemHost)
], OpenAtLoginPreference.prototype, "host", void 0);
OpenAtLoginPreference = __decorate([
    provide(PREFERENCE_SHELL_ITEM),
    injectable()
], OpenAtLoginPreference);

;

export { OpenAtLoginPreference };
