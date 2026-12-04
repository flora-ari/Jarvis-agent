import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_SHELL } from '../../../../../../consts/identifiers';
import { DEBUG_CAPABLE } from '../../../../../../consts/identifiers';
import { logCalls } from '../../../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class DebugConsoleWebService extends readonly_events_ReadonlyEvents {
    async open() {
        if (!this.debugCapable) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'The Host Debug Console is unavailable in this environment');
        }
        try {
            await this.shell.openConsole();
        } catch (error) {
            throw interface_error_InterfaceError(error, 'The Host Debug Console could not be opened');
        }
    }
}
__decorate([
    inject(CLIENT_NODE_SHELL),
    __metadata("design:type", typeof ClientNodeShellFacade === "undefined" ? Object : ClientNodeShellFacade)
], DebugConsoleWebService.prototype, "shell", void 0);
__decorate([
    inject(DEBUG_CAPABLE),
    __metadata("design:type", Boolean)
], DebugConsoleWebService.prototype, "debugCapable", void 0);
DebugConsoleWebService = __decorate([
    logCalls(),
    injectable()
], DebugConsoleWebService);

;

export { DebugConsoleWebService };
