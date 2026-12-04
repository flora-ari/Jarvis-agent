import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_DEBUG_DEMO } from '../../../../../../consts/identifiers';
import { DEBUG_CAPABLE } from '../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';








class DebugDemoWebService extends readonly_events_ReadonlyEvents {
    async getState() {
        if (!this.debugCapable || !this.delegate) {
            return {
                available: false,
                enabled: false,
                selections: {
                    chat: null,
                    memories: null,
                    tasks: null,
                    other: null
                },
                scenarioId: null,
                scenarios: [],
                configuration: null
            };
        }
        try {
            return await this.delegate.getState();
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Demo state could not be read');
        }
    }
    async setSelection(params) {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Demo mode is unavailable');
        }
        try {
            await this.delegate.setSelection(params);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Demo selection could not be applied');
        }
    }
    async setEnabled(params) {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Demo mode is unavailable');
        }
        try {
            await this.delegate.setEnabled(params);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Demo mode could not be changed');
        }
    }
    async resetToBaseline() {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Demo mode is unavailable');
        }
        try {
            await this.delegate.resetToBaseline();
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Demo baseline could not be restored');
        }
    }
    async importScenario() {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Demo mode is unavailable');
        }
        try {
            return await this.delegate.importScenario();
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Demo scenario could not be imported');
        }
    }
    async exportScenario(params) {
        if (!this.debugCapable || !this.delegate) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Demo mode is unavailable');
        }
        try {
            await this.delegate.exportScenario(params);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'Demo scenario could not be exported');
        }
    }
}
__decorate([
    inject(CLIENT_NODE_DEBUG_DEMO),
    optional_optional(),
    __metadata("design:type", typeof IWebExtendedDebugDemoModule === "undefined" ? Object : IWebExtendedDebugDemoModule)
], DebugDemoWebService.prototype, "delegate", void 0);
__decorate([
    inject(DEBUG_CAPABLE),
    __metadata("design:type", Boolean)
], DebugDemoWebService.prototype, "debugCapable", void 0);
DebugDemoWebService = __decorate([
    injectable()
], DebugDemoWebService);

;

export { DebugDemoWebService };
