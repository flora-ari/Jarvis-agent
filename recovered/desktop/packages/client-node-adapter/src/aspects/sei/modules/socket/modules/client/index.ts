import { nodeWebSocketDiagnostics } from './modules/transport-diagnostics/index';
import { ClassicSocketClient } from '../../../../../../../../socket/src/classic/index';
import { CLIENT_NODE_SOCKET_TRANSPORT } from '../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';








class UserSocketClientProvider {
    create(config) {
        const diagnostics = !this.transport.webSocket && !config.webSocket && !config.readTransportDiagnostics && typeof globalThis.WebSocket === 'function' ? nodeWebSocketDiagnostics(globalThis.WebSocket) : {};
        return new ClassicSocketClient({
            ...config,
            ...diagnostics,
            ...this.transport
        });
    }
    /** Private diagnostics use the same configured, proxy-aware HTTP transport as this Socket. */ async request(input, init) {
        return await (this.transport.fetch ?? globalThis.fetch)(input, init);
    }
    constructor(){
        this.transport = {};
    }
}
__decorate([
    inject(CLIENT_NODE_SOCKET_TRANSPORT),
    optional_optional(),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], UserSocketClientProvider.prototype, "transport", void 0);
UserSocketClientProvider = __decorate([
    injectable()
], UserSocketClientProvider);

;

export { UserSocketClientProvider };
