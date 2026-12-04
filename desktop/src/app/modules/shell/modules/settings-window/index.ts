import { SETTINGS_PANEL_IDLE_DESTROY_ENV_KEY } from './consts';
import { SETTINGS_PANEL_IDLE_DESTROY_MAX_MS } from './consts';
import { isSettingsPanelWindowUrl } from './utils';
import { SETTINGS_PANEL_WINDOW_NAME } from './consts';
import { SETTINGS_PANEL_READY_SELECTOR } from './consts';
import { projectControlRect } from './utils';
import { resolveSettingsDisplayWorkArea } from './utils';
import { resolveCenteredSettingsBounds } from './utils';
import { rectanglesIntersect } from './utils';
import { resolveClampedSettingsBounds } from './utils';
import { rectanglesEqual } from './utils';
import { SETTINGS_PANEL_OPEN_EVENT } from './consts';
import { DesktopAssets } from '../../../assets/index';
import { DesktopConfiguration } from '../../../configuration/index';
import { ShellWebContext } from '../web-context/index';
import { ShellAccountWindows } from '../account-windows/index';
import { ShellDiagnostics } from '../diagnostics/index';
import { ShellQuitState } from '../quit-state/index';
import { ShellChildWindowLoading } from '../security/modules/child-window-loading/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















const isVisibleOpenerWindow = (opener)=>{
    if (!opener || opener.isDestroyed() || !opener.isVisible() || opener.isMinimized()) {
        return false;
    }
    const bounds = opener.getBounds();
    return bounds.width > 0 && bounds.height > 0;
};
const resolveSettingsIdleDestroyMs = ()=>{
    const raw = process.env[SETTINGS_PANEL_IDLE_DESTROY_ENV_KEY]?.trim();
    if (!raw) {
        return (/* inlined export .SETTINGS_PANEL_IDLE_DESTROY_MS */300000);
    }
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < (/* inlined export .SETTINGS_PANEL_IDLE_DESTROY_MIN_MS */1000) || parsed > SETTINGS_PANEL_IDLE_DESTROY_MAX_MS) {
        return (/* inlined export .SETTINGS_PANEL_IDLE_DESTROY_MS */300000);
    }
    return parsed;
};
class ShellSettingsWindow {
    matches(url) {
        return isSettingsPanelWindowUrl(url, this.context.current.webOrigin);
    }
    matchesOpenIntent(url, frameName) {
        return frameName === SETTINGS_PANEL_WINDOW_NAME && this.matches(url);
    }
    registerOpenIntent(url, frameName, preload = false, opener) {
        if (!this.matchesOpenIntent(url, frameName) || this.quitState.isQuitting) {
            return false;
        }
        if (!preload) {
            this.clearIdleDestroyTimer();
            this.revealRequestedAt ??= Date.now();
            this.captureTargetDisplay(opener);
        }
        if (this.pendingIntent) {
            if (!preload && this.pendingIntent.url !== url) {
                this.pendingView = new URL(url).searchParams.get('view') ?? undefined;
            }
            return false;
        }
        this.pendingIntent = {
            url,
            revision: this.accountWindows.revision
        };
        return true;
    }
    /** Ordinary opens preserve the page; preloads never focus or navigate an existing window. */ reuse(url, preload = false, opener) {
        const window = this.window;
        if (!window || window.isDestroyed()) {
            return false;
        }
        if (preload) {
            return true;
        }
        this.clearIdleDestroyTimer();
        this.captureTargetDisplay(opener);
        const view = new URL(url).searchParams.get('view');
        if (view && view !== '/settings') {
            if (this.ready) {
                this.navigate(window, view);
            } else if (url !== this.initialUrl) {
                this.pendingView = view;
            }
        }
        this.requestReveal();
        return true;
    }
    attach(window, url) {
        const intent = this.pendingIntent;
        this.pendingIntent = undefined;
        if (!intent || intent.url !== url || intent.revision !== this.accountWindows.revision || this.quitState.isQuitting || !this.matches(url)) {
            window.destroy();
            this.clearRevealTimer();
            this.clearIdleDestroyTimer();
            this.clearTargetDisplay();
            this.revealRequestedAt = undefined;
            return false;
        }
        this.clearIdleDestroyTimer();
        this.window = window;
        this.initialUrl = url;
        this.ready = false;
        this.visible = false;
        this.hasBeenShown = false;
        this.loading = this.childWindowLoading.open(window, {
            initialUrl: url,
            backgroundColor: window.getBackgroundColor(),
            presentation: 'default',
            waitForNonBlank: false,
            deferReveal: true,
            readySelector: SETTINGS_PANEL_READY_SELECTOR
        });
        window.on('close', (event)=>{
            if (this.quitState.isQuitting || this.window !== window || !this.ready) {
                return;
            }
            event.preventDefault();
            this.clearRevealTimer();
            this.clearTargetDisplay();
            this.revealRequestedAt = undefined;
            this.visible = false;
            window.hide();
            this.scheduleIdleDestroy(window);
        });
        window.on('show', ()=>{
            if (this.window === window) {
                this.visible = true;
                this.hasBeenShown = true;
                this.clearIdleDestroyTimer();
            }
        });
        window.on('hide', ()=>{
            if (this.window === window && this.revealRequestedAt === undefined) {
                this.visible = false;
                this.scheduleIdleDestroy(window);
            }
        });
        window.webContents.on('destroyed', ()=>{
            if (this.window === window) {
                this.clearRevealTimer();
                this.clearIdleDestroyTimer();
                this.clearTargetDisplay();
                this.window = undefined;
                this.initialUrl = undefined;
                this.loading = undefined;
                this.ready = false;
                this.visible = false;
                this.hasBeenShown = false;
                this.revealRequestedAt = undefined;
            }
        });
        this.waitForContent(window, this.loading);
        if (this.revealRequestedAt !== undefined) {
            this.requestReveal();
        }
        return true;
    }
    projectTo(webContentsId, rect, target) {
        const source = this.window;
        if (!source || source.isDestroyed() || source.webContents.id !== webContentsId || !target || target.isDestroyed()) {
            return undefined;
        }
        return projectControlRect(rect, source, target);
    }
    close() {
        const window = this.window;
        if (window && !window.isDestroyed()) {
            window.close();
        }
    }
    destroy() {
        const window = this.window;
        this.clearRevealTimer();
        this.clearIdleDestroyTimer();
        this.clearTargetDisplay();
        this.window = undefined;
        this.initialUrl = undefined;
        this.pendingIntent = undefined;
        this.pendingView = undefined;
        this.loading = undefined;
        this.ready = false;
        this.visible = false;
        this.hasBeenShown = false;
        this.revealRequestedAt = undefined;
        if (window && !window.isDestroyed()) {
            window.destroy();
        }
    }
    requestReveal() {
        this.clearIdleDestroyTimer();
        this.revealRequestedAt ??= Date.now();
        if (this.ready) {
            this.reveal();
            return;
        }
        if (this.revealTimer !== undefined) {
            return;
        }
        const remaining = Math.max(0, (/* inlined export .SETTINGS_PANEL_REVEAL_TIMEOUT_MS */500) - (Date.now() - this.revealRequestedAt));
        this.revealTimer = setTimeout(()=>{
            this.revealTimer = undefined;
            this.reveal();
        }, remaining);
    }
    reveal() {
        const window = this.window;
        if (!window || window.isDestroyed() || this.revealRequestedAt === undefined) {
            return;
        }
        this.clearRevealTimer();
        this.clearIdleDestroyTimer();
        const wasMinimized = window.isMinimized();
        if (wasMinimized) {
            window.restore();
        }
        if (!this.visible || wasMinimized) {
            this.positionBeforeReveal(window);
        }
        this.clearTargetDisplay();
        this.revealRequestedAt = undefined;
        this.visible = true;
        this.hasBeenShown = true;
        if (this.ready) {
            window.show();
            window.focus();
        } else {
            this.loading?.reveal();
        }
    }
    clearRevealTimer() {
        if (this.revealTimer !== undefined) {
            clearTimeout(this.revealTimer);
            this.revealTimer = undefined;
        }
    }
    scheduleIdleDestroy(window) {
        this.clearIdleDestroyTimer();
        if (this.quitState.isQuitting || this.window !== window || window.isDestroyed()) {
            return;
        }
        const idleMs = resolveSettingsIdleDestroyMs();
        const timer = setTimeout(()=>{
            this.idleDestroyTimer = undefined;
            if (this.quitState.isQuitting || this.window !== window || window.isDestroyed() || this.visible || this.revealRequestedAt !== undefined) {
                return;
            }
            this.diagnostics.record('desktop_settings_window_idle_recycled', {
                idle_ms: idleMs
            });
            this.destroy();
        }, idleMs);
        timer.unref?.();
        this.idleDestroyTimer = timer;
    }
    clearIdleDestroyTimer() {
        if (this.idleDestroyTimer !== undefined) {
            clearTimeout(this.idleDestroyTimer);
            this.idleDestroyTimer = undefined;
        }
    }
    async waitForContent(window, loading) {
        await loading.ready;
        if (this.window !== window || window.isDestroyed()) {
            return;
        }
        this.ready = true;
        if (this.pendingView) {
            const view = this.pendingView;
            this.pendingView = undefined;
            await this.navigate(window, view);
        }
        this.reveal();
        if (this.window === window && !window.isDestroyed() && !this.visible && this.revealRequestedAt === undefined) {
            this.scheduleIdleDestroy(window);
        }
    }
    getWindowOptions(dark = false, opener) {
        const display = this.resolveTargetDisplay(opener);
        const workArea = resolveSettingsDisplayWorkArea(display);
        const bounds = resolveCenteredSettingsBounds(workArea, {
            width: (/* inlined export .SETTINGS_PANEL_WIDTH */898),
            height: (/* inlined export .SETTINGS_PANEL_HEIGHT */730)
        });
        const options = {
            autoHideMenuBar: true,
            backgroundColor: dark ? '#202020' : '#f7f7f7',
            x: bounds.x,
            y: bounds.y,
            width: (/* inlined export .SETTINGS_PANEL_WIDTH */898),
            height: bounds.height,
            minWidth: (/* inlined export .SETTINGS_PANEL_WIDTH */898),
            maxWidth: (/* inlined export .SETTINGS_PANEL_WIDTH */898),
            minHeight: Math.min((/* inlined export .SETTINGS_PANEL_MIN_HEIGHT */500), workArea.height),
            resizable: true,
            maximizable: false,
            fullscreenable: false,
            show: false,
            useContentSize: true,
            titleBarStyle: 'hiddenInset',
            webPreferences: {
                preload: this.assets.preloadPath,
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
                session: external_electron_.session.defaultSession,
                webviewTag: false
            }
        };
        if (this.configuration.platform !== 'darwin') {
            options.minimizable = false;
            options.titleBarStyle = 'hidden';
            options.titleBarOverlay = {
                color: '#00000000',
                height: 32,
                ...this.configuration.platform === 'linux' ? {
                    symbolColor: '#000000'
                } : {}
            };
        }
        return options;
    }
    captureTargetDisplay(opener) {
        this.targetOpener = opener;
        this.fallbackTargetDisplay = this.resolveTargetDisplay(opener);
    }
    clearTargetDisplay() {
        this.targetOpener = undefined;
        this.fallbackTargetDisplay = undefined;
    }
    resolveTargetDisplay(opener) {
        if (isVisibleOpenerWindow(opener)) {
            return external_electron_.screen.getDisplayMatching(opener.getBounds());
        }
        return external_electron_.screen.getDisplayNearestPoint(external_electron_.screen.getCursorScreenPoint());
    }
    resolveRevealTargetDisplay() {
        if (isVisibleOpenerWindow(this.targetOpener)) {
            return external_electron_.screen.getDisplayMatching(this.targetOpener.getBounds());
        }
        if (this.fallbackTargetDisplay) {
            return this.fallbackTargetDisplay;
        }
        return external_electron_.screen.getDisplayNearestPoint(external_electron_.screen.getCursorScreenPoint());
    }
    positionBeforeReveal(window) {
        const targetDisplay = this.resolveRevealTargetDisplay();
        const workArea = resolveSettingsDisplayWorkArea(targetDisplay);
        const currentBounds = window.getBounds();
        const [contentWidth = currentBounds.width, contentHeight = currentBounds.height] = window.getContentSize();
        const frameExtraWidth = Math.max(0, currentBounds.width - contentWidth);
        const frameExtraHeight = Math.max(0, currentBounds.height - contentHeight);
        const availableContentHeight = Math.max(1, workArea.height - frameExtraHeight);
        const minimumContentHeight = Math.min((/* inlined export .SETTINGS_PANEL_MIN_HEIGHT */500), availableContentHeight);
        const minimumFrameHeight = minimumContentHeight + frameExtraHeight;
        window.setMinimumSize((/* inlined export .SETTINGS_PANEL_WIDTH */898) + frameExtraWidth, minimumFrameHeight);
        const currentDisplay = external_electron_.screen.getDisplayMatching(currentBounds);
        const preserveExistingPosition = this.hasBeenShown && currentDisplay.id === targetDisplay.id && rectanglesIntersect(currentBounds, workArea);
        const desiredHeight = this.hasBeenShown ? Math.max(minimumFrameHeight, currentBounds.height) : Math.min((/* inlined export .SETTINGS_PANEL_HEIGHT */730), availableContentHeight) + frameExtraHeight;
        const nextBounds = preserveExistingPosition ? resolveClampedSettingsBounds(currentBounds, workArea, minimumFrameHeight) : resolveCenteredSettingsBounds(workArea, {
            width: (/* inlined export .SETTINGS_PANEL_WIDTH */898) + frameExtraWidth,
            height: desiredHeight
        });
        if (rectanglesEqual(currentBounds, nextBounds)) {
            return;
        }
        window.setBounds(nextBounds, false);
        // On Windows, moving a window across displays with different scale factors can
        // apply the previous display's DPI on the first setBounds; re-apply to snap.
        if (this.configuration.platform === 'win32' && !rectanglesEqual(window.getBounds(), nextBounds)) {
            window.setBounds(nextBounds, false);
        }
    }
    async navigate(window, href) {
        try {
            await window.webContents.executeJavaScript(`window.dispatchEvent(new CustomEvent(${JSON.stringify(SETTINGS_PANEL_OPEN_EVENT)}, { detail: ${JSON.stringify({
                href
            })} }))`);
        } catch (error) {
            console.error('[desktop] failed to navigate Settings', error);
        }
    }
    constructor(){
        this.ready = false;
        this.visible = false;
        this.hasBeenShown = false;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellSettingsWindow.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellSettingsWindow.prototype, "configuration", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellSettingsWindow.prototype, "context", void 0);
__decorate([
    inject(ShellAccountWindows),
    __metadata("design:type", typeof ShellAccountWindows === "undefined" ? Object : ShellAccountWindows)
], ShellSettingsWindow.prototype, "accountWindows", void 0);
__decorate([
    inject(ShellDiagnostics),
    __metadata("design:type", typeof ShellDiagnostics === "undefined" ? Object : ShellDiagnostics)
], ShellSettingsWindow.prototype, "diagnostics", void 0);
__decorate([
    inject(ShellQuitState),
    __metadata("design:type", typeof ShellQuitState === "undefined" ? Object : ShellQuitState)
], ShellSettingsWindow.prototype, "quitState", void 0);
__decorate([
    inject(ShellChildWindowLoading),
    __metadata("design:type", typeof ShellChildWindowLoading === "undefined" ? Object : ShellChildWindowLoading)
], ShellSettingsWindow.prototype, "childWindowLoading", void 0);
ShellSettingsWindow = __decorate([
    injectable()
], ShellSettingsWindow);

;

export { isVisibleOpenerWindow, resolveSettingsIdleDestroyMs, ShellSettingsWindow };
