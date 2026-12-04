import { readAuthorizationState } from './utils';
import { interface_error_InterfaceError } from '../../../../../../../../../../base/interface-error/index';
import { readPendingOAuthCallback } from './utils';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_SHELL } from '../../../../../../../../../../consts/identifiers';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class AccountBrowserAuthorization {
    async open(request) {
        try {
            const expectedCallback = new URL(request.callbackUrl);
            const expectedState = readAuthorizationState(request.authorizationUrl);
            return await this.waitForResult(request, expectedCallback, expectedState);
        } catch (error) {
            throw interface_error_InterfaceError(error, 'OAuth browser authorization could not be started.');
        }
    }
    async waitForResult(request, expectedCallback, expectedState) {
        return await new Promise((resolve, reject)=>{
            let settled = false;
            let authorizationStarted = false;
            let timer;
            let openTimer;
            const clearOpenTimer = ()=>{
                if (openTimer !== undefined) {
                    clearTimeout(openTimer);
                    openTimer = undefined;
                }
            };
            const cleanup = ()=>{
                clearOpenTimer();
                if (timer !== undefined) {
                    clearTimeout(timer);
                    timer = undefined;
                }
                try {
                    external_electron_.app.removeListener('second-instance', handleSecondInstance);
                    external_electron_.app.removeListener('open-url', handleOpenUrl);
                    external_electron_.app.removeListener('before-quit', handleQuit);
                } catch  {
                // A settled attempt must not remain pending if Electron is already shutting down.
                }
            };
            const finish = (settle, value)=>{
                if (settled) {
                    return;
                }
                settled = true;
                cleanup();
                settle(value);
            };
            const handleSecondInstance = (_event, commandLine)=>{
                if (!authorizationStarted || settled) {
                    return;
                }
                const callback = readPendingOAuthCallback(commandLine, expectedCallback, expectedState);
                if (callback) {
                    finish(resolve, callback);
                }
            };
            const activateApplication = async ()=>{
                try {
                    await this.shell.activate();
                } catch  {
                // A valid callback still completes sign-in if the application cannot be foregrounded.
                }
            };
            const handleOpenUrl = (event, url)=>{
                if (!authorizationStarted || settled) {
                    return;
                }
                const callback = readPendingOAuthCallback([
                    url
                ], expectedCallback, expectedState);
                if (callback) {
                    event.preventDefault();
                    finish(resolve, callback);
                    activateApplication();
                }
            };
            const handleQuit = ()=>{
                finish(reject, interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'OAuth authorization was cancelled.'));
            };
            const openBrowser = async ()=>{
                try {
                    authorizationStarted = true;
                    await this.shell.openExternal(request.authorizationUrl);
                    clearOpenTimer();
                } catch  {
                    // OS opener errors can include the authorization URL. Never retain their raw cause.
                    finish(reject, interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The system browser or Today link handler is unavailable. Check your default apps and try again.'));
                }
            };
            timer = setTimeout(()=>{
                finish(reject, interface_error_InterfaceError(base_InterfaceErrorCode.DeadlineExceeded, 'OAuth authorization timed out.'));
            }, request.timeoutMs);
            openTimer = setTimeout(()=>{
                finish(reject, interface_error_InterfaceError(base_InterfaceErrorCode.DeadlineExceeded, 'The system browser took too long to open.'));
            }, (/* inlined export .AUTHORIZATION_BROWSER_OPEN_TIMEOUT_MS */30000));
            try {
                external_electron_.app.on('second-instance', handleSecondInstance);
                external_electron_.app.on('open-url', handleOpenUrl);
                external_electron_.app.on('before-quit', handleQuit);
                openBrowser();
            } catch  {
                finish(reject, interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'OAuth browser authorization could not be started.'));
            }
        });
    }
}
__decorate([
    inject(CLIENT_NODE_SHELL),
    __metadata("design:type", typeof ClientNodeShellFacade === "undefined" ? Object : ClientNodeShellFacade)
], AccountBrowserAuthorization.prototype, "shell", void 0);
AccountBrowserAuthorization = __decorate([
    injectable()
], AccountBrowserAuthorization);

;

export { AccountBrowserAuthorization };
