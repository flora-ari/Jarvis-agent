import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { BROWSER_CONNECTION_PATTERN } from './consts';
import { BROWSER_TARGET_PATTERN } from './consts';
import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { publicBrowserErrorCode } from './utils';
import { parseBrowserTicket } from './utils';
import { BROWSER_FRAME_MAX_BYTES } from './consts';
import { isBrowserCommandAllowed } from './utils';
import { CLIENT_NODE_WEB_REQUEST_CONTEXT } from '../../../../consts/identifiers';
import { AccountShellService } from '../../../sei/modules/account/index';
import { BrowserViewerTransport } from './modules/transport/index';
import { TrafficLanePreference } from '../../../sei/modules/preferences/modules/traffic-lane/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class BrowserViewerWebService extends readonly_events_ReadonlyEvents {
    async subscribe(eventName, listener) {
        const surface = this.surface();
        const subscription = await super.subscribe(eventName, (event)=>{
            if (this.connections.get(event.connectionId)?.surface === surface) {
                return listener(event);
            }
        });
        this.consumers.set(surface, (this.consumers.get(surface) ?? 0) + 1);
        let active = true;
        return {
            unsubscribe: async ()=>{
                if (!active) {
                    return;
                }
                active = false;
                const remaining = (this.consumers.get(surface) ?? 1) - 1;
                this.consumers.set(surface, remaining);
                if (remaining === 0) {
                    for (const owned of this.connections.values()){
                        if (owned.surface === surface) {
                            this.release(owned);
                        }
                    }
                }
                await subscription.unsubscribe();
            }
        };
    }
    async connect(params) {
        const surface = this.surface();
        if (!BROWSER_CONNECTION_PATTERN.test(params.connectionId) || !BROWSER_TARGET_PATTERN.test(params.target) || params.mode !== 'view' && params.mode !== 'control') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Invalid Browser connection');
        }
        if (this.disposed || !this.consumers.get(surface)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Subscribe before connecting to Browser');
        }
        if (this.connections.has(params.connectionId) || [
            ...this.connections.values()
        ].filter((connection)=>connection.surface === surface).length >= 64) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'Browser connection is already active');
        }
        const owned = {
            params,
            surface,
            controller: new AbortController()
        };
        this.connections.set(params.connectionId, owned);
        try {
            this.initializeTask ??= this.initialize();
            await this.initializeTask;
            const identity = await this.account.getFreshUserSocketAuthContext();
            if (!identity) {
                this.publish(owned, {
                    type: 'error',
                    status: 401
                });
                this.release(owned);
                return;
            }
            owned.identity = identity;
            if (!this.isCurrent(owned)) {
                this.release(owned);
                return;
            }
            const { apiBaseUrl, webOrigin } = this.account.runtimeSnapshot;
            const endpoint = new URL(`/v1/browser/${params.target}/ticket`, apiBaseUrl);
            const response = await this.transport.ticket(endpoint.href, identity, params.mode, owned.controller.signal, ()=>{
                if (!this.isCurrent(owned)) {
                    throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The Browser connection changed.');
                }
            });
            let envelope;
            try {
                envelope = await response.json();
            } catch  {
            // Preserve a rejecting HTTP status even when an upstream proxy returns non-JSON.
            }
            if (!this.isCurrent(owned)) {
                this.release(owned);
                return;
            }
            if (!response.ok) {
                const code = publicBrowserErrorCode(envelope);
                this.publish(owned, {
                    type: 'error',
                    status: response.status,
                    ...code ? {
                        code
                    } : {}
                });
                this.release(owned);
                return;
            }
            const { address, ticket } = parseBrowserTicket(envelope, apiBaseUrl, params.target, response.headers.get('date'));
            const url = new URL(address);
            const headers = {
                Origin: webOrigin
            };
            url.searchParams.set('framesEnabled', 'false');
            if (identity.trafficLane) {
                url.searchParams.set('lane', identity.trafficLane);
                headers['X-Traffic-Lane'] = identity.trafficLane;
            }
            const socket = this.transport.create(url.href, {
                protocols: [
                    'today-browser-v1',
                    `today-browser-ticket.${ticket}`
                ],
                headers
            });
            owned.socket = socket;
            const onOpen = ()=>{
                if (!this.isCurrent(owned)) {
                    this.release(owned);
                    return;
                }
                clearTimeout(owned.timer);
                this.publish(owned, {
                    type: 'open'
                });
            };
            const onMessage = (event)=>{
                if (!this.isCurrent(owned)) {
                    this.release(owned);
                    return;
                }
                if (typeof event.data !== 'string' || event.data.length > BROWSER_FRAME_MAX_BYTES) {
                    this.publish(owned, {
                        type: 'error'
                    });
                    this.release(owned);
                    return;
                }
                this.publish(owned, {
                    type: 'message',
                    message: event.data
                });
            };
            const onClose = ()=>{
                this.publish(owned, {
                    type: 'close'
                });
                this.release(owned);
            };
            const onError = ()=>{
                this.publish(owned, {
                    type: 'error'
                });
                this.release(owned);
            };
            socket.addEventListener('open', onOpen);
            socket.addEventListener('message', onMessage);
            socket.addEventListener('close', onClose);
            socket.addEventListener('error', onError);
            owned.cleanup = ()=>{
                socket.removeEventListener('open', onOpen);
                socket.removeEventListener('message', onMessage);
                socket.removeEventListener('close', onClose);
                socket.removeEventListener('error', onError);
            };
            owned.timer = setTimeout(onError, 20000);
        } catch  {
            if (this.connections.get(params.connectionId) === owned && !owned.controller.signal.aborted) {
                this.publish(owned, {
                    type: 'error'
                });
            }
            this.release(owned);
        }
    }
    async send({ connectionId, message }) {
        const owned = this.owned(connectionId);
        if (!owned || !this.isCurrent(owned) || owned.socket?.readyState !== (/* inlined export .BROWSER_SOCKET_OPEN */1)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Browser connection is unavailable');
        }
        if (!isBrowserCommandAllowed(message, owned.params.mode)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Invalid Browser command');
        }
        owned.socket.send(message);
    }
    async close({ connectionId }) {
        const owned = this.owned(connectionId);
        if (owned) {
            this.release(owned);
        }
    }
    async dispose() {
        this.disposed = true;
        this.releaseAll();
        await Promise.allSettled([
            this.initializeTask
        ]);
        await Promise.allSettled(this.accountSubscriptions.map(async (subscription)=>subscription.unsubscribe()));
        this.accountSubscriptions = [];
    }
    surface() {
        const surface = this.context.surface;
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell") && surface !== (/* inlined export .ClientRuntimeSurface.QuickChat */"quick-chat") && surface !== (/* inlined export .ClientRuntimeSurface.SettingsPanel */"settings-panel") && surface !== (/* inlined export .ClientRuntimeSurface.BrowserViewer */"browser-viewer")) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Browser requires a trusted product surface');
        }
        return surface;
    }
    owned(connectionId) {
        const owned = this.connections.get(connectionId);
        if (owned?.surface !== this.surface()) {
            return undefined;
        }
        return owned;
    }
    isCurrent(owned) {
        return !this.disposed && !owned.controller.signal.aborted && this.connections.get(owned.params.connectionId) === owned && !!owned.identity && this.account.isCurrentUserSocketAuthContext(owned.identity);
    }
    publish(owned, event) {
        if (this.connections.get(owned.params.connectionId) === owned) {
            this.emit('event', {
                connectionId: owned.params.connectionId,
                ...event
            });
        }
    }
    release(owned) {
        if (this.connections.get(owned.params.connectionId) !== owned) {
            return;
        }
        this.connections.delete(owned.params.connectionId);
        owned.controller.abort();
        clearTimeout(owned.timer);
        owned.cleanup?.();
        const socket = owned.socket;
        if (!socket) {
            return;
        }
        try {
            if (owned.params.mode === 'control' && socket.readyState === (/* inlined export .BROWSER_SOCKET_OPEN */1)) {
                socket.send(JSON.stringify({
                    type: 'control_release'
                }));
            }
        } catch  {
        // The authenticated Runtime also revokes ownership when the socket closes.
        }
        try {
            socket.close();
        } catch  {
        // A destroyed transport must not prevent releasing other owned connections.
        }
    }
    async initialize() {
        const transitionEvents = [
            'beforeSwitch',
            'beforeSignOut'
        ];
        for (const eventName of transitionEvents){
            this.accountSubscriptions.push(await this.account.subscribe(eventName, this.releaseAll));
        }
        this.accountSubscriptions.push(await this.account.subscribe('changed', (snapshot)=>{
            if (snapshot.status === (/* inlined export .AccountStatus.SignedOut */"signed-out")) {
                this.releaseAll();
            }
        }));
        const unsubscribeLane = this.trafficLane.subscribeChanged(()=>{
            for (const owned of this.connections.values()){
                this.publish(owned, {
                    type: 'close'
                });
                this.release(owned);
            }
        });
        this.accountSubscriptions.push({
            unsubscribe: async ()=>unsubscribeLane()
        });
    }
    constructor(...args){
        super(...args), this.connections = new Map(), this.consumers = new Map(), this.accountSubscriptions = [], this.disposed = false, this.releaseAll = ()=>{
            for (const owned of this.connections.values()){
                this.release(owned);
            }
        };
    }
}
__decorate([
    inject(CLIENT_NODE_WEB_REQUEST_CONTEXT),
    __metadata("design:type", typeof ClientNodeWebRequestContext === "undefined" ? Object : ClientNodeWebRequestContext)
], BrowserViewerWebService.prototype, "context", void 0);
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], BrowserViewerWebService.prototype, "account", void 0);
__decorate([
    inject(BrowserViewerTransport),
    __metadata("design:type", typeof BrowserViewerTransport === "undefined" ? Object : BrowserViewerTransport)
], BrowserViewerWebService.prototype, "transport", void 0);
__decorate([
    inject(TrafficLanePreference),
    __metadata("design:type", typeof TrafficLanePreference === "undefined" ? Object : TrafficLanePreference)
], BrowserViewerWebService.prototype, "trafficLane", void 0);
BrowserViewerWebService = __decorate([
    injectable()
], BrowserViewerWebService);

;

export { BrowserViewerWebService };
