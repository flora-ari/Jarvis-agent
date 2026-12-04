import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { UNSUPPORTED_SOCKET_DEBUG_MESSAGE } from './consts';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';







class DebugSocketShellService extends readonly_events_ReadonlyEvents {
    async getState() {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, UNSUPPORTED_SOCKET_DEBUG_MESSAGE);
    }
    async setPreferredTransport(params) {
        const { transport: _transport } = params;
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, UNSUPPORTED_SOCKET_DEBUG_MESSAGE);
    }
    async setOffline(params) {
        const { enabled: _enabled } = params;
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, UNSUPPORTED_SOCKET_DEBUG_MESSAGE);
    }
    async setPacketLoss(params) {
        const { enabled: _enabled } = params;
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, UNSUPPORTED_SOCKET_DEBUG_MESSAGE);
    }
    async disconnectWorker() {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, UNSUPPORTED_SOCKET_DEBUG_MESSAGE);
    }
}
DebugSocketShellService = __decorate([
    injectable()
], DebugSocketShellService);

;

export { DebugSocketShellService };
