import { isBrowserViewerWindowUrl } from '../../utils';
import { BROWSER_VIEWER_WINDOW_NAME } from './consts';
import { BROWSER_VIEWER_INITIAL_CHROME } from '../../../../../../packages/opal-shell-geometry/src/browser-viewer';
import { BROWSER_VIEWER_GEOMETRY } from '../../../../../../packages/opal-shell-geometry/src/browser-viewer';
import { fitBrowserViewer } from '../../../../../../packages/opal-shell-geometry/src/browser-viewer';
import { browserViewerMinimumSize } from '../../../../../../packages/opal-shell-geometry/src/browser-viewer';
import { browserViewerHeight } from '../../../../../../packages/opal-shell-geometry/src/browser-viewer';
import { browserViewerPreferredSize } from '../../../../../../packages/opal-shell-geometry/src/browser-viewer';
import { DesktopAssets } from '../../../assets/index';
import { DesktopConfiguration } from '../../../configuration/index';
import { ShellWebContext } from '../web-context/index';
import { ShellWindowChrome } from '../window-chrome/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class ShellBrowserViewerWindow {
    matches(url) {
        return isBrowserViewerWindowUrl(url, this.context.current.webOrigin);
    }
    matchesOpenIntent(url, frameName) {
        return frameName === BROWSER_VIEWER_WINDOW_NAME && this.matches(url);
    }
    /** Brings an open window for the same session forward; other sessions get their own window. */ reuse(url) {
        const window = this.windows.get(url)?.window;
        if (!window || window.isDestroyed()) {
            return false;
        }
        if (window.isMinimized()) {
            window.restore();
        }
        window.show();
        window.focus();
        return true;
    }
    attach(window, url) {
        const entry = {
            window,
            chrome: BROWSER_VIEWER_INITIAL_CHROME
        };
        this.windows.set(url, entry);
        if (this.configuration.platform === 'darwin') {
            this.chrome.applyRoundedWindow(window, BROWSER_VIEWER_GEOMETRY.windowRadius, 'circular');
            // Electron's macOS delegate derives both axes from height. Disable that
            // projection once; the native delegate constrains each AppKit proposal.
            window.setAspectRatio(0);
            this.applyGeometry(window, entry.chrome);
            window.on('will-resize', ()=>this.resizing.add(window));
            window.on('resized', ()=>{
                this.resizing.delete(window);
                this.applyGeometry(window, entry.chrome);
            });
            window.on('enter-full-screen', ()=>this.chrome.applyRoundedWindow(window, 0, 'circular'));
            window.on('leave-full-screen', ()=>{
                this.chrome.applyRoundedWindow(window, BROWSER_VIEWER_GEOMETRY.windowRadius, 'circular');
                this.applyGeometry(window, entry.chrome);
            });
            window.on('unmaximize', ()=>this.applyGeometry(window, entry.chrome));
        }
        window.webContents.on('destroyed', ()=>{
            if (this.windows.get(url)?.window === window) {
                this.windows.delete(url);
            }
        });
    }
    close() {
        const windows = [
            ...this.windows.values()
        ];
        this.windows.clear();
        for (const { window } of windows){
            if (!window.isDestroyed()) {
                window.close();
            }
        }
    }
    setResizeConstraint(webContentsId, params) {
        if (this.configuration.platform !== 'darwin' || params.aspectRatio !== BROWSER_VIEWER_GEOMETRY.aspectRatio) {
            return false;
        }
        const entry = [
            ...this.windows.values()
        ].find(({ window })=>!window.isDestroyed() && window.webContents.id === webContentsId);
        if (!entry) {
            return false;
        }
        entry.chrome = params.extraSize;
        this.applyGeometry(entry.window, entry.chrome);
        return true;
    }
    applyGeometry(window, chrome) {
        if (window.isDestroyed()) {
            return;
        }
        const [width = 0, height = 0] = window.getContentSize();
        const frame = window.getBounds();
        const frameExtra = {
            width: frame.width - width,
            height: frame.height - height
        };
        const available = external_electron_.screen.getDisplayMatching(frame).workAreaSize;
        const contentAvailable = {
            width: Math.max(0, available.width - frameExtra.width),
            height: Math.max(0, available.height - frameExtra.height)
        };
        const minimum = fitBrowserViewer(browserViewerMinimumSize(chrome).width, contentAvailable, chrome);
        window.setMinimumSize(Math.round(minimum.width) + frameExtra.width, Math.round(minimum.height) + frameExtra.height);
        this.chrome.setResizeConstraint(window, BROWSER_VIEWER_GEOMETRY.aspectRatio, {
            width: chrome.width + frameExtra.width,
            height: chrome.height + frameExtra.height
        });
        // Fullscreen/maximized use the system's available rectangle and contain-fit.
        if (window.isFullScreen() || window.isMaximized() || this.resizing.has(window)) {
            return;
        }
        const next = fitBrowserViewer(Math.max(width, minimum.width), contentAvailable, chrome);
        const nextWidth = Math.round(next.width);
        const nextHeight = Math.round(browserViewerHeight(nextWidth, chrome));
        if (width !== nextWidth || height !== nextHeight) {
            window.setContentSize(nextWidth, nextHeight);
        }
    }
    getWindowOptions() {
        const minimum = browserViewerMinimumSize(BROWSER_VIEWER_INITIAL_CHROME);
        const preferred = browserViewerPreferredSize(BROWSER_VIEWER_INITIAL_CHROME);
        const options = {
            autoHideMenuBar: true,
            backgroundColor: '#ffffff',
            width: preferred.width,
            height: preferred.height,
            minWidth: minimum.width,
            minHeight: minimum.height,
            resizable: true,
            maximizable: true,
            fullscreenable: true,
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
        // Keep the native titlebar: roundedCorners=false also hides traffic lights.
        if (this.configuration.platform !== 'darwin') {
            options.titleBarStyle = 'hidden';
            options.titleBarOverlay = {
                color: '#00000000',
                symbolColor: '#1A1A1A',
                height: BROWSER_VIEWER_GEOMETRY.nativeTitleBarOverlayHeight
            };
        }
        return options;
    }
    constructor(){
        // Keyed by viewer URL: `matches` admits only the canonical `?target=<UUID>` form,
        // so each URL identifies exactly one browser session.
        this.windows = new Map();
        this.resizing = new WeakSet();
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellBrowserViewerWindow.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellBrowserViewerWindow.prototype, "configuration", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellBrowserViewerWindow.prototype, "context", void 0);
__decorate([
    inject(ShellWindowChrome),
    __metadata("design:type", typeof ShellWindowChrome === "undefined" ? Object : ShellWindowChrome)
], ShellBrowserViewerWindow.prototype, "chrome", void 0);
ShellBrowserViewerWindow = __decorate([
    injectable()
], ShellBrowserViewerWindow);

;

export { ShellBrowserViewerWindow };
