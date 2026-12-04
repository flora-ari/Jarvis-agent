import { createNoopSubscription } from './utils';
import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { isAllowedExternalUrl } from './utils';
import { isValidSurfaceSize } from './utils';
import { isValidSurfaceSizeAnimation } from './utils';
import { isValidSurfacePreparation } from './utils';
import { CLIENT_NODE_SHELL } from '../../../../consts/identifiers';
import { CLIENT_NODE_WEB_REQUEST_CONTEXT } from '../../../../consts/identifiers';
import { CLIENT_NODE_REPORT_WEB_READY } from '../../../../consts/identifiers';
import { UpdateShellService } from '../../../sei/modules/update/index';
import { ShellWebAuthentication } from './modules/web-authentication/index';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';












class ShellWebService {
    subscribe(eventName, listener) {
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            return createNoopSubscription();
        }
        return this.shell.subscribe(eventName, listener);
    }
    async getForegroundState() {
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            return false;
        }
        return this.shell.isForeground();
    }
    async reportReady(params) {
        const { surface, webContentsId, isCurrentMainFrame } = this.requestContext;
        if (!this.reportWebReady || surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell") || isCurrentMainFrame !== true || webContentsId === undefined || !Number.isSafeInteger(webContentsId) || webContentsId <= 0) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Startup readiness requires the main application document');
        }
        this.reportWebReady(params.surface, webContentsId);
    }
    async activate() {
        await this.shell.activate();
    }
    async projectToAppShell(rect) {
        const { surface, webContentsId } = this.requestContext;
        if (surface !== (/* inlined export .ClientRuntimeSurface.SettingsPanel */"settings-panel") || webContentsId === undefined) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'No desktop settings surface');
        }
        if (![
            rect.x,
            rect.y,
            rect.width,
            rect.height
        ].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Expected a finite, nonempty control rectangle');
        }
        const projected = this.shell.projectToAppShell(webContentsId, rect);
        if (!projected) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The requested surface is unavailable');
        }
        return projected;
    }
    async dismiss() {
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        await this.shell.dismiss(surface);
    }
    async openExternal(params) {
        const { url } = params;
        if (!isAllowedExternalUrl(url)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Shell external URL must use HTTP or HTTPS');
        }
        await this.shell.openExternal(url);
    }
    async openWebAuthenticationSession(params) {
        await this.webAuthentication.open(params);
    }
    async closeWebAuthenticationSession(params) {
        await this.webAuthentication.close(params);
    }
    async quitApplication() {
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Application quit is only available from the main application surface');
        }
        if (!this.update.canQuitForRequiredUpdate()) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'Application quit is only available while a required update is presented');
        }
        await this.shell.quit();
    }
    async restartApplication() {
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Application restart is only available from the main application surface');
        }
        await this.shell.restart();
    }
    async resetApplication() {
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        if (surface !== (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell")) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Application reset is only available from the main application surface');
        }
        const requested = await this.shell.reset();
        if (!requested) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Application reset could not be prepared');
        }
    }
    async setSize(params) {
        if (!isValidSurfaceSize(params)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Shell surface dimensions must be positive safe integers');
        }
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        const applied = await this.shell.setSize(surface, params);
        if (!applied) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Host surface size could not be applied');
        }
    }
    async setResizeConstraint(params) {
        const valid = Number.isFinite(params.aspectRatio) && params.aspectRatio > 0 && params.aspectRatio <= 100 && [
            params.extraSize.width,
            params.extraSize.height
        ].every((value)=>Number.isFinite(value) && value >= 0 && value <= 4096);
        if (!valid) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Invalid surface resize constraint');
        }
        const { surface, webContentsId } = this.requestContext;
        if (surface !== (/* inlined export .ClientRuntimeSurface.BrowserViewer */"browser-viewer") || webContentsId === undefined) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Resize constraints require a calling Browser Viewer window');
        }
        const applied = await this.shell.setResizeConstraint(surface, webContentsId, params);
        if (!applied) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Host resize constraint could not be applied');
        }
    }
    async animateSize(params) {
        if (!isValidSurfaceSizeAnimation(params)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Shell surface size needs a positive safe integer dimension and a valid transition');
        }
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        const result = await this.shell.animateSize(surface, params);
        if (result === 'superseded') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'Host surface resize was superseded by a newer frame change');
        }
        if (result === 'unavailable') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Host surface could not be resized');
        }
    }
    async prepareSize(params) {
        if (!isValidSurfacePreparation(params)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Shell surface preparation needs a positive safe integer dimension');
        }
        const surface = this.requestContext.surface ?? (/* inlined export .ClientRuntimeSurface.AppShell */"app-shell");
        const prepared = await this.shell.prepareSize(surface, params);
        if (!prepared) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Host surface could not be prepared');
        }
    }
}
__decorate([
    inject(CLIENT_NODE_SHELL),
    __metadata("design:type", typeof ClientNodeShellFacade === "undefined" ? Object : ClientNodeShellFacade)
], ShellWebService.prototype, "shell", void 0);
__decorate([
    inject(CLIENT_NODE_WEB_REQUEST_CONTEXT),
    __metadata("design:type", typeof ClientNodeWebRequestContext === "undefined" ? Object : ClientNodeWebRequestContext)
], ShellWebService.prototype, "requestContext", void 0);
__decorate([
    inject(CLIENT_NODE_REPORT_WEB_READY),
    optional_optional(),
    __metadata("design:type", Object)
], ShellWebService.prototype, "reportWebReady", void 0);
__decorate([
    inject(UpdateShellService),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], ShellWebService.prototype, "update", void 0);
__decorate([
    inject(ShellWebAuthentication),
    __metadata("design:type", typeof ShellWebAuthentication === "undefined" ? Object : ShellWebAuthentication)
], ShellWebService.prototype, "webAuthentication", void 0);
ShellWebService = __decorate([
    logCalls(),
    injectable()
], ShellWebService);

;

export { ShellWebService };
