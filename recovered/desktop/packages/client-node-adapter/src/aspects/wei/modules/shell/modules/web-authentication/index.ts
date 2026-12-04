import { isAllowedWebAuthenticationAuthorizationUrl } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { WEB_AUTHENTICATION_CALLBACK_SCHEME } from './consts';
import { isExpectedWebAuthenticationCallback } from './utils';
import { CROSS_PLATFORM_INTERFACE } from '../../../../../../consts/identifiers';
import { CLIENT_NODE_WEB_REQUEST_CONTEXT } from '../../../../../../consts/identifiers';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ShellWebAuthentication {
    async close({ sessionId }) {
        const session = this.sessions.get(sessionId);
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (!session || session.surface !== surface) {
            return;
        }
        session.closed = true;
        if (session.dispatched) {
            await this.cpi.macos.closeWebAuthenticationSession({
                sessionId: session.nativeId
            });
        }
    }
    async open(params) {
        const { authorizationUrl, callbackTarget, sessionId, timeoutMs = (/* inlined export .WEB_AUTHENTICATION_TIMEOUT_MS */600000) } = params;
        if (!isAllowedWebAuthenticationAuthorizationUrl(authorizationUrl)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Shell web authentication requires a credential-free HTTPS authorization URL');
        }
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell") && surface !== (/* inlined export .ClientRuntimeSurface.QuickChat */"quick-chat") && surface !== (/* inlined export .ClientRuntimeSurface.SettingsPanel */"settings-panel")) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Shell web authentication is only available from a trusted application surface');
        }
        if (sessionId !== undefined && !/^[A-Za-z0-9_-]{1,128}$/.test(sessionId)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Invalid authentication session ID');
        }
        if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 45 * 60000) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Invalid authentication timeout');
        }
        if (sessionId && this.sessions.has(sessionId)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'Authentication session ID is already active');
        }
        const owned = sessionId ? {
            nativeId: (0,external_node_crypto_.randomUUID)(),
            surface,
            closed: false,
            dispatched: false
        } : undefined;
        if (sessionId && owned) {
            this.sessions.set(sessionId, owned);
        }
        try {
            const { platform } = await this.cpi.system.getSystemInfo();
            if (platform !== cpi_SystemPlatform.MacOS) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'System web authentication sessions are only supported on macOS');
            }
            if (owned?.closed) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'Authentication session was closed');
            }
            if (owned) {
                owned.dispatched = true;
            }
            const result = await this.cpi.macos.openWebAuthenticationSession({
                authorizationUrl,
                callbackScheme: WEB_AUTHENTICATION_CALLBACK_SCHEME,
                timeoutMs,
                ...owned ? {
                    sessionId: owned.nativeId
                } : {}
            });
            if (!isExpectedWebAuthenticationCallback(result.callbackUrl, callbackTarget)) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The system web authentication session returned an unexpected callback');
            }
        } finally{
            if (sessionId) {
                this.sessions.delete(sessionId);
            }
        }
    }
    constructor(){
        this.sessions = new Map();
    }
}
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof ICrossPlatformInterface === "undefined" ? Object : ICrossPlatformInterface)
], ShellWebAuthentication.prototype, "cpi", void 0);
__decorate([
    inject(CLIENT_NODE_WEB_REQUEST_CONTEXT),
    __metadata("design:type", typeof ClientNodeWebRequestContext === "undefined" ? Object : ClientNodeWebRequestContext)
], ShellWebAuthentication.prototype, "requestContext", void 0);
ShellWebAuthentication = __decorate([
    injectable()
], ShellWebAuthentication);

;

export { ShellWebAuthentication };
