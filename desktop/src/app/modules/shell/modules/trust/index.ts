import { matchesHttpAccountSurface } from './utils';
import { isTodayDemoSceneUrl } from '../../../../../modules/today-demo-document/index';
import { hasExactOrigin } from '../../utils';
import { isBrowserViewerWindowUrl } from '../../utils';
import { isSettingsPanelWindowUrl } from '../settings-window/utils';
import { ShellWebContext } from '../web-context/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class ShellWebContentsTrust {
    attach(webContents, surface) {
        const previousSurface = this.surfaceByWebContents.get(webContents);
        if (previousSurface !== undefined && previousSurface !== surface) {
            this.webContentsBySurface.delete(previousSurface);
        }
        const previousWebContents = this.webContentsBySurface.get(surface);
        if (previousWebContents && previousWebContents !== webContents) {
            this.surfaceByWebContents.delete(previousWebContents);
        }
        this.surfaceByWebContents.set(webContents, surface);
        this.webContentsBySurface.set(surface, webContents);
    }
    attachHttpSurface(webContents, surface) {
        this.httpSurfaces.set(webContents, surface);
    }
    detachHttpSurfaces() {
        const contents = [
            ...this.httpSurfaces.keys()
        ];
        this.httpSurfaces.clear();
        for (const sender of contents){
            this.detach(sender);
        }
        return contents;
    }
    detach(webContents) {
        this.httpSurfaces.delete(webContents);
        const surface = this.surfaceByWebContents.get(webContents);
        if (surface === undefined) {
            return;
        }
        this.surfaceByWebContents.delete(webContents);
        if (this.webContentsBySurface.get(surface) === webContents) {
            this.webContentsBySurface.delete(surface);
        }
    }
    resolveHttpSurface(sender, expectedSurface) {
        if (expectedSurface === undefined && this.resolveSurface(sender) !== null) {
            return true;
        }
        const surface = this.httpSurfaces.get(sender);
        if (!surface || expectedSurface !== undefined && surface !== expectedSurface || sender.isDestroyed() || sender.session !== external_electron_.session.defaultSession) {
            return false;
        }
        return matchesHttpAccountSurface(sender.getURL(), this.context.current.webOrigin, surface);
    }
    resolveSurface(sender) {
        const surface = this.surfaceByWebContents.get(sender);
        if (surface === undefined || this.webContentsBySurface.get(surface) !== sender) {
            return null;
        }
        if (sender.isDestroyed() || sender.session !== external_electron_.session.defaultSession) {
            return null;
        }
        const url = sender.getURL();
        if (isTodayDemoSceneUrl(url) || !hasExactOrigin(url, this.context.current.webOrigin)) {
            return null;
        }
        if (surface === (/* inlined export .ClientRuntimeSurface.BrowserViewer */"browser-viewer") && !isBrowserViewerWindowUrl(sender.getURL(), this.context.current.webOrigin)) {
            return null;
        }
        if (surface === (/* inlined export .ClientRuntimeSurface.SettingsPanel */"settings-panel") && !isSettingsPanelWindowUrl(url, this.context.current.webOrigin)) {
            return null;
        }
        return surface;
    }
    constructor(){
        this.surfaceByWebContents = new Map();
        this.httpSurfaces = new Map();
        this.webContentsBySurface = new Map();
    }
}
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellWebContentsTrust.prototype, "context", void 0);
ShellWebContentsTrust = __decorate([
    injectable()
], ShellWebContentsTrust);

;

export { ShellWebContentsTrust };
