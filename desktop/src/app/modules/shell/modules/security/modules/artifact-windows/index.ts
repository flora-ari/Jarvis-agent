import { isArtifactPreviewWindowUrl } from '../../../../utils';
import { ARTIFACT_PREVIEW_WINDOW_NAME_PREFIX } from './consts';
import { ARTIFACT_EXTERNAL_BROWSER_WINDOW_NAME } from './consts';
import { ARTIFACT_WINDOW_OPTIONS } from './consts';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { ShellWebContext } from '../../../web-context/index';
import { ShellAccountWindows } from '../../../account-windows/index';
import { ShellQuitState } from '../../../quit-state/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class ShellArtifactWindows {
    matches(url) {
        return isArtifactPreviewWindowUrl(url, this.context.current.webOrigin);
    }
    matchesOpenIntent(url, frameName) {
        return frameName.startsWith(ARTIFACT_PREVIEW_WINDOW_NAME_PREFIX) && this.matches(url);
    }
    matchesExternalBrowserIntent(frameName) {
        return frameName === ARTIFACT_EXTERNAL_BROWSER_WINDOW_NAME;
    }
    /** Fence delayed window creation against account or runtime-context transitions. */ registerOpenIntent(url, frameName) {
        if (!this.matchesOpenIntent(url, frameName) || this.quitState.isQuitting) {
            return false;
        }
        const context = this.currentContext;
        for (const [name, intent] of this.intents){
            if (intent.context !== context) {
                this.intents.delete(name);
            }
        }
        this.intents.set(frameName, {
            context,
            url
        });
        while(this.intents.size > (/* inlined export .MAX_PENDING_ARTIFACT_INTENTS */32)){
            const oldest = this.intents.keys().next().value;
            if (oldest !== undefined) {
                this.intents.delete(oldest);
            }
        }
        return true;
    }
    /** Returns false when an account transition invalidated the pending open intent. */ attach(window, url, frameName) {
        const intent = this.intents.get(frameName);
        this.intents.delete(frameName);
        if (!intent || intent.url !== url || intent.context !== this.currentContext || this.quitState.isQuitting || !this.matchesOpenIntent(url, frameName)) {
            window.destroy();
            return false;
        }
        // No close interception: Electron destroys each auxiliary window and renderer.
        return true;
    }
    allowsClipboardWrite(browserSession, permission, requestingUrl, isMainFrame) {
        return browserSession === external_electron_.session.defaultSession && permission === 'clipboard-sanitized-write' && isMainFrame && this.matches(requestingUrl);
    }
    getWindowOptions() {
        return {
            ...ARTIFACT_WINDOW_OPTIONS,
            titleBarStyle: this.configuration.platform === 'darwin' ? 'hiddenInset' : 'default',
            webPreferences: {
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
                session: external_electron_.session.defaultSession,
                webviewTag: false
            }
        };
    }
    get currentContext() {
        return JSON.stringify([
            this.accountWindows.revision,
            this.context.current
        ]);
    }
    constructor(){
        this.intents = new Map();
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellArtifactWindows.prototype, "configuration", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellArtifactWindows.prototype, "context", void 0);
__decorate([
    inject(ShellAccountWindows),
    __metadata("design:type", typeof ShellAccountWindows === "undefined" ? Object : ShellAccountWindows)
], ShellArtifactWindows.prototype, "accountWindows", void 0);
__decorate([
    inject(ShellQuitState),
    __metadata("design:type", typeof ShellQuitState === "undefined" ? Object : ShellQuitState)
], ShellArtifactWindows.prototype, "quitState", void 0);
ShellArtifactWindows = __decorate([
    injectable()
], ShellArtifactWindows);

;

export { ShellArtifactWindows };
