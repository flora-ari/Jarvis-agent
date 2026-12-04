import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_DEBUG_TODAY_DEMO } from '../../../../../../consts/identifiers';
import { DEBUG_CAPABLE } from '../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';








class DebugTodayDemoWebService {
    async getState() {
        if (!this.debugCapable || !this.delegate) {
            return {
                available: false,
                packages: [],
                active: null,
                preview: null,
                error: null
            };
        }
        return await this.invoke((owner)=>owner.getState());
    }
    async importPackage() {
        return await this.invoke((owner)=>owner.importPackage());
    }
    async createPreview(params) {
        return await this.invoke((owner)=>owner.createPreview(params));
    }
    async disposePreview(params) {
        await this.invoke((owner)=>owner.disposePreview(params));
    }
    async setSelection(params) {
        await this.invoke((owner)=>owner.setSelection(params));
    }
    async exportPackage(params) {
        return await this.invoke((owner)=>owner.exportPackage(params));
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
                        throw interface_error_InterfaceError(error, 'Today Demo subscription could not be removed');
                    }
                }
            });
        });
    }
    async invoke(action) {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Today Demo is unavailable');
        }
        try {
            return await action(this.delegate);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Today Demo operation failed');
        }
    }
}
__decorate([
    inject(CLIENT_NODE_DEBUG_TODAY_DEMO),
    optional_optional(),
    __metadata("design:type", typeof IWebExtendedDebugTodayDemoModule === "undefined" ? Object : IWebExtendedDebugTodayDemoModule)
], DebugTodayDemoWebService.prototype, "delegate", void 0);
__decorate([
    inject(DEBUG_CAPABLE),
    __metadata("design:type", Boolean)
], DebugTodayDemoWebService.prototype, "debugCapable", void 0);
DebugTodayDemoWebService = __decorate([
    injectable()
], DebugTodayDemoWebService);

;

export { DebugTodayDemoWebService };
