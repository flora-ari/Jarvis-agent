import { PreferenceShellItem } from '../base/preference/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { PreferencesState } from '../state/index';
import { DesktopNotificationPresentation } from '../../../socket/modules/notifications/modules/delivery/modules/presentation/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class MessageNotificationsPreference extends PreferenceShellItem {
    get available() {
        try {
            return this.presentation.isSupported();
        } catch  {
            return false;
        }
    }
    get writable() {
        return this.available;
    }
    async loadValue() {
        await this.state.initialize();
        // 默认开启；展示能力与系统授权不会改写用户已保存的意愿。
        return this.state.persisted.messageNotificationsEnabled ?? true;
    }
    async setPreferenceValue(value) {
        await this.prepareValueUpdate();
        if (typeof value !== 'boolean') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The message-notifications preference must be a boolean.');
        }
        const persisted = await this.state.mutate((current)=>{
            if ((current.messageNotificationsEnabled ?? true) === value) {
                return current;
            }
            const { messageNotificationsEnabled: _previous, ...rest } = current;
            // 只持久化 false：true 是默认值，写盘只会积灰。
            if (value) {
                return rest;
            }
            return {
                ...rest,
                messageNotificationsEnabled: false
            };
        });
        if (!persisted) {
            return;
        }
        this.updateCurrentValue(persisted.messageNotificationsEnabled ?? true);
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .WellKnownPreferenceId.MessageNotificationsEnabled */"message-notifications.enabled"), this.debugOnly = false;
    }
}
__decorate([
    inject(PreferencesState),
    __metadata("design:type", typeof PreferencesState === "undefined" ? Object : PreferencesState)
], MessageNotificationsPreference.prototype, "state", void 0);
__decorate([
    inject(DesktopNotificationPresentation),
    __metadata("design:type", typeof DesktopNotificationPresentation === "undefined" ? Object : DesktopNotificationPresentation)
], MessageNotificationsPreference.prototype, "presentation", void 0);
MessageNotificationsPreference = __decorate([
    injectable()
], MessageNotificationsPreference);

;

export { MessageNotificationsPreference };
