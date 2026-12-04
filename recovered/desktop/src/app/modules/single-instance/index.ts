import { resolveDesktopDeepLinkScheme } from '../../../consts/deep-link';
import { deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT } from '../../../consts/deep-link';
import { resolveDesktopActivationRequest } from './utils';
import { mergeDesktopActivationRequests } from './utils';
import { DesktopConfiguration } from '../configuration/index';
import { ShellShortcuts } from '../shell/modules/shortcuts/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class DesktopSingleInstance {
    tryAcquire(onExcluded) {
        if (this.acquired !== undefined) {
            return this.acquired;
        }
        const { application, platform } = this.configuration;
        const { buildEnvironment, releaseRegion } = this.configuration.current;
        const scheme = resolveDesktopDeepLinkScheme(buildEnvironment, releaseRegion);
        if (platform === 'darwin') {
            application.on('open-url', this.handleOpenUrl);
            this.acquired = true;
            return true;
        }
        this.acquired = application.requestSingleInstanceLock();
        if (!this.acquired) {
            onExcluded?.();
            // On Windows, requestSingleInstanceLock() synchronously forwards activation via WM_COPYDATA
            // before app.whenReady(). Calling app.quit() before ready can trigger Chromium pre-ready
            // teardown access violations (0xC0000005); exit(0) terminates cleanly once excluded is flushed.
            if (platform === 'win32' && typeof application.exit === 'function' && !application.isReady?.()) {
                application.exit(0);
            } else {
                application.quit();
            }
            return false;
        }
        // A dev protocol entry only forwards to a running instance. It must not
        // create a new profile or Native Host after that development process exits.
        if (process.argv.includes(deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT)) {
            this.acquired = false;
            onExcluded?.();
            application.quit();
            return false;
        }
        if (this.shortcuts.consumeActivation(process.argv)) {
            this.acquired = false;
            onExcluded?.();
            application.quit();
            return false;
        }
        application.on('second-instance', this.handleSecondInstance);
        const launchRequest = resolveDesktopActivationRequest(process.argv, scheme);
        if (launchRequest) {
            this.dispatchActivation(launchRequest);
        }
        return true;
    }
    bindActivation(handler) {
        this.activationHandler = handler;
        const pending = this.activationPending;
        if (!pending) {
            return;
        }
        this.activationPending = undefined;
        handler(pending);
    }
    dispatchActivation(request) {
        const handler = this.activationHandler;
        if (!handler) {
            this.activationPending = mergeDesktopActivationRequests(this.activationPending, request);
            return;
        }
        handler(request);
    }
    constructor(){
        this.handleOpenUrl = (event, url)=>{
            const { buildEnvironment, releaseRegion } = this.configuration.current;
            const scheme = resolveDesktopDeepLinkScheme(buildEnvironment, releaseRegion);
            const request = resolveDesktopActivationRequest([
                url
            ], scheme);
            if (!request) {
                return;
            }
            event.preventDefault();
            this.dispatchActivation(request);
        };
        this.handleSecondInstance = (_event, commandLine)=>{
            if (this.shortcuts.consumeActivation(commandLine)) {
                return;
            }
            const { buildEnvironment, releaseRegion } = this.configuration.current;
            const scheme = resolveDesktopDeepLinkScheme(buildEnvironment, releaseRegion);
            const request = resolveDesktopActivationRequest(commandLine, scheme) ?? {};
            this.dispatchActivation(request);
        };
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopSingleInstance.prototype, "configuration", void 0);
__decorate([
    inject(ShellShortcuts),
    __metadata("design:type", typeof ShellShortcuts === "undefined" ? Object : ShellShortcuts)
], DesktopSingleInstance.prototype, "shortcuts", void 0);
DesktopSingleInstance = __decorate([
    injectable()
], DesktopSingleInstance);

;

export { DesktopSingleInstance };
