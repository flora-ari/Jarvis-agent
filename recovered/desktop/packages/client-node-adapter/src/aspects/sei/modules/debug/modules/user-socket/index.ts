import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { toDebugSocketPacketRecord } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { DEBUG_CAPABLE } from '../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class DebugUserSocketShellService extends readonly_events_ReadonlyEvents {
    async subscribe(eventName, listener) {
        this.assertSupported();
        return super.subscribe(eventName, listener);
    }
    /** Records one event emitted by the active Node-owned User Socket. */ record(event) {
        if (!this.debugCapable) {
            return;
        }
        const record = toDebugSocketPacketRecord(event);
        if (!record) {
            return;
        }
        this.emit('recorded', record);
    }
    assertSupported() {
        if (!this.debugCapable) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'User Socket debugging is unavailable in this environment');
        }
    }
}
__decorate([
    inject(DEBUG_CAPABLE),
    __metadata("design:type", Boolean)
], DebugUserSocketShellService.prototype, "debugCapable", void 0);
DebugUserSocketShellService = __decorate([
    injectable()
], DebugUserSocketShellService);

;

export { DebugUserSocketShellService };
