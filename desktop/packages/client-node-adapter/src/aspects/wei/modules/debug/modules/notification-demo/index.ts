import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_DEBUG_NOTIFICATION_DEMO } from '../../../../../../consts/identifiers';
import { DEBUG_CAPABLE } from '../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';








class DebugNotificationDemoWebService {
    async getState() {
        if (!this.debugCapable || !this.delegate) {
            return {
                available: false,
                presets: [],
                system: null,
                error: null
            };
        }
        return await this.invoke((owner)=>owner.getState());
    }
    async getPreset(params) {
        return await this.invoke((owner)=>owner.getPreset(params));
    }
    async importPreset() {
        return await this.invoke((owner)=>owner.importPreset());
    }
    async exportPreset(params) {
        return await this.invoke((owner)=>owner.exportPreset(params));
    }
    async deletePreset(params) {
        return await this.invoke((owner)=>owner.deletePreset(params));
    }
    async schedule(params) {
        return await this.invoke((owner)=>owner.schedule(params));
    }
    async cancelPending() {
        return await this.invoke((owner)=>owner.cancelPending());
    }
    async subscribe(eventName, listener) {
        return await this.invoke(async (owner)=>{
            const subscription = await owner.subscribe(eventName, async (state)=>{
                try {
                    await listener(state);
                } catch  {
                // Consumer failures must not interrupt the application-owned state publisher.
                }
            });
            return Object.freeze({
                unsubscribe: async ()=>{
                    try {
                        await subscription.unsubscribe();
                    } catch (error) {
                        throw interface_error_InterfaceError(error, 'Notification Demo subscription could not be removed');
                    }
                }
            });
        });
    }
    async invoke(action) {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Notification Demo is unavailable');
        }
        try {
            return await action(this.delegate);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Notification Demo operation failed');
        }
    }
}
__decorate([
    inject(CLIENT_NODE_DEBUG_NOTIFICATION_DEMO),
    optional_optional(),
    __metadata("design:type", typeof IWebExtendedDebugNotificationDemoModule === "undefined" ? Object : IWebExtendedDebugNotificationDemoModule)
], DebugNotificationDemoWebService.prototype, "delegate", void 0);
__decorate([
    inject(DEBUG_CAPABLE),
    __metadata("design:type", Boolean)
], DebugNotificationDemoWebService.prototype, "debugCapable", void 0);
DebugNotificationDemoWebService = __decorate([
    injectable()
], DebugNotificationDemoWebService);

;

export { DebugNotificationDemoWebService };
