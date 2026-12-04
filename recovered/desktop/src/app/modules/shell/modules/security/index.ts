import { isAllowedAudioPermission } from './utils';
import { isAllowedClipboardWritePermission } from './utils';
import { hasExactOrigin } from '../../utils';
import { blocksTodayDemoNavigation } from './modules/today-demo-navigation/index';
import { PAYWALL_POPUP_WINDOW_NAMES } from './consts';
import { SETTINGS_PANEL_WINDOW_NAME } from '../settings-window/consts';
import { SETTINGS_PANEL_PRELOAD_FEATURE } from '../settings-window/consts';
import { BROWSER_VIEWER_WINDOW_NAME } from '../browser-viewer-window/consts';
import { isBriefWindowOpenAllowed } from './utils';
import { isProductWindowOpenAllowed } from './utils';
import { resolveDesktopDeepLinkScheme } from '../../../../../consts/deep-link';
import { isDesktopOAuthCallbackUrl } from '../../../../../consts/deep-link';
import { isTodayDemoSceneUrl } from '../../../../../modules/today-demo-document/index';
import { isNavigationAllowed } from './utils';
import { isWindowOpenAllowed } from './utils';
import { isLocalWebOrigin } from '../web-context/utils';
import { ShellBrowserViewerWindow } from '../browser-viewer-window/index';
import { ShellSettingsWindow } from '../settings-window/index';
import { DesktopWebRuntime } from '../../../web-runtime/index';
import { ShellBusinessLicenseWindow } from './modules/business-license-window/index';
import { ShellArtifactWindows } from './modules/artifact-windows/index';
import { DesktopConfiguration } from '../../../configuration/index';
import { ShellChildWindowLoading } from './modules/child-window-loading/index';
import { ShellExternalBrowser } from '../external/index';
import { ShellRequestHeaders } from '../request-headers/index';
import { ShellWebContentsTrust } from '../trust/index';
import { ShellWebContext } from '../web-context/index';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';




























const POPUP_PARTITION_PREFIX = 'today-shell-popup-';
class ShellSecurity {
    configure(window) {
        this.configureWindow(window, 'application');
    }
    configureWindow(window, navigationPolicy) {
        const browserSession = window.webContents.session;
        const localWebOrigin = this.localWebOrigin;
        browserSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details)=>{
            const { isMainFrame, mediaType, requestingUrl, securityOrigin } = details;
            const sourceUrl = securityOrigin ?? requestingUrl ?? requestingOrigin;
            const mediaTypes = mediaType ? [
                mediaType
            ] : [];
            return isAllowedAudioPermission(permission, sourceUrl, mediaTypes, isMainFrame, localWebOrigin) || isAllowedClipboardWritePermission(permission, sourceUrl, isMainFrame, navigationPolicy, localWebOrigin) || this.artifactWindows.allowsClipboardWrite(browserSession, permission, requestingUrl ?? '', isMainFrame) || this.allowsArtifactFullscreen(browserSession, webContents, permission, requestingUrl, isMainFrame, [
                requestingOrigin,
                securityOrigin
            ]);
        });
        browserSession.setPermissionRequestHandler((webContents, permission, callback, details)=>{
            const { isMainFrame, requestingUrl } = details;
            const mediaTypes = 'mediaTypes' in details ? details.mediaTypes ?? [] : [];
            const securityOrigin = 'securityOrigin' in details ? details.securityOrigin : undefined;
            const sourceUrl = securityOrigin || requestingUrl;
            const allowed = isAllowedAudioPermission(permission, sourceUrl, mediaTypes, isMainFrame, localWebOrigin) || isAllowedClipboardWritePermission(permission, sourceUrl, isMainFrame, navigationPolicy, localWebOrigin) || this.artifactWindows.allowsClipboardWrite(browserSession, permission, requestingUrl, isMainFrame) || this.allowsArtifactFullscreen(browserSession, webContents, permission, requestingUrl, isMainFrame, [
                securityOrigin
            ]);
            callback(allowed);
        });
        this.configureWebContents(window, navigationPolicy);
    }
    allowsArtifactFullscreen(browserSession, webContents, permission, requestingUrl, isMainFrame, origins) {
        if (permission !== 'fullscreen' || browserSession !== external_electron_.session.defaultSession || !webContents || !isMainFrame || !this.artifactWindows.matches(requestingUrl ?? '')) {
            return false;
        }
        return origins.every((origin)=>origin === undefined || hasExactOrigin(origin, this.context.current.webOrigin)) && this.trust.resolveHttpSurface(webContents, 'artifact');
    }
    configureWebContents(window, navigationPolicy) {
        const { webContents } = window;
        webContents.on('will-attach-webview', (event)=>{
            event.preventDefault();
        });
        webContents.on('will-frame-navigate', (event)=>{
            if (blocksTodayDemoNavigation({
                frame: event.frame,
                initiator: event.initiator,
                url: event.url,
                webOrigin: this.context.current.webOrigin,
                sceneDocumentOrigin: this.webRuntime.origin
            })) {
                event.preventDefault();
            }
        });
        webContents.on('will-navigate', (event, url)=>{
            if (this.isOAuthCallback(url, navigationPolicy)) {
                event.preventDefault();
                window.close();
                return;
            }
            if (this.isNavigationAllowed(url, navigationPolicy)) {
                return;
            }
            event.preventDefault();
        });
        webContents.on('will-redirect', (event, url)=>{
            if (blocksTodayDemoNavigation({
                frame: event.frame,
                initiator: event.initiator,
                url,
                webOrigin: this.context.current.webOrigin,
                sceneDocumentOrigin: this.webRuntime.origin
            })) {
                event.preventDefault();
                return;
            }
            if (this.isOAuthCallback(url, navigationPolicy)) {
                event.preventDefault();
                window.close();
                return;
            }
            if (this.isNavigationAllowed(url, navigationPolicy)) {
                return;
            }
            event.preventDefault();
        });
        webContents.setWindowOpenHandler(({ frameName, url, features })=>{
            if ( true && PAYWALL_POPUP_WINDOW_NAMES.has(frameName)) {
                return {
                    action: 'deny'
                };
            }
            if (frameName === SETTINGS_PANEL_WINDOW_NAME || this.settingsWindow.matches(url)) {
                const settingsFeatures = features?.split(',').map((feature)=>feature.trim()) ?? [];
                const preload = settingsFeatures.includes(SETTINGS_PANEL_PRELOAD_FEATURE);
                if (navigationPolicy !== 'application' || !this.settingsWindow.matchesOpenIntent(url, frameName) || this.settingsWindow.reuse(url, preload, window) || !this.settingsWindow.registerOpenIntent(url, frameName, preload, window)) {
                    return {
                        action: 'deny'
                    };
                }
                return {
                    action: 'allow',
                    overrideBrowserWindowOptions: this.settingsWindow.getWindowOptions(settingsFeatures.includes('today-settings-dark'), window)
                };
            }
            if (frameName === BROWSER_VIEWER_WINDOW_NAME || this.browserViewerWindow.matches(url)) {
                if (navigationPolicy !== 'application' && navigationPolicy !== 'settings' || !this.browserViewerWindow.matchesOpenIntent(url, frameName) || this.browserViewerWindow.reuse(url)) {
                    return {
                        action: 'deny'
                    };
                }
                return {
                    action: 'allow',
                    overrideBrowserWindowOptions: this.browserViewerWindow.getWindowOptions()
                };
            }
            if (navigationPolicy === 'browser-viewer') {
                return {
                    action: 'deny'
                };
            }
            if (navigationPolicy !== 'popup' && this.artifactWindows.matches(url)) {
                if (this.artifactWindows.registerOpenIntent(url, frameName)) {
                    return {
                        action: 'allow',
                        overrideBrowserWindowOptions: this.artifactWindows.getWindowOptions()
                    };
                }
                return {
                    action: 'deny'
                };
            }
            if (navigationPolicy === 'artifact') {
                if (this.artifactWindows.matchesExternalBrowserIntent(frameName)) {
                    this.externalBrowser.tryOpen(url);
                }
                return {
                    action: 'deny'
                };
            }
            const isApplicationSurface = navigationPolicy === 'application' || navigationPolicy === 'settings' || navigationPolicy === 'brief';
            const isBriefWindow = navigationPolicy === 'application' && isBriefWindowOpenAllowed(url, frameName, this.context.current.webOrigin);
            const isProductWindow = isBriefWindow || (navigationPolicy === 'application' || navigationPolicy === 'settings') && isProductWindowOpenAllowed(url, frameName, this.context.current.webOrigin);
            if (isApplicationSurface && !isProductWindow) {
                if (this.businessLicenseWindow.tryOpen(url)) {
                    return {
                        action: 'deny'
                    };
                }
                this.externalBrowser.tryOpen(url);
                return {
                    action: 'deny'
                };
            }
            if (!isProductWindow && !this.isWindowOpenAllowed(url, navigationPolicy)) {
                return {
                    action: 'deny'
                };
            }
            const popupPartition = isBriefWindow ? undefined : `${POPUP_PARTITION_PREFIX}${(0,external_node_crypto_.randomUUID)()}`;
            const popupSession = popupPartition ? external_electron_.session.fromPartition(popupPartition) : external_electron_.session.defaultSession;
            const isPaywallWindow = (navigationPolicy === 'application' || navigationPolicy === 'settings') && isProductWindow && PAYWALL_POPUP_WINDOW_NAMES.has(frameName);
            const isChromelessWindow = isBriefWindow || isPaywallWindow;
            const titleBarStyle = isChromelessWindow ? this.configuration.platform === 'darwin' ? 'hiddenInset' : 'hidden' : 'default';
            this.requestHeaders.configure(popupSession);
            return {
                action: 'allow',
                overrideBrowserWindowOptions: {
                    autoHideMenuBar: true,
                    backgroundColor: '#ffffff',
                    height: 720,
                    show: false,
                    ...isChromelessWindow && this.configuration.platform !== 'darwin' ? {
                        titleBarOverlay: {
                            color: '#00000000',
                            height: (/* inlined export .CHILD_WINDOW_TITLE_BAR_HEIGHT */48),
                            symbolColor: '#1A1A1A'
                        }
                    } : {},
                    titleBarStyle,
                    width: 560,
                    webPreferences: {
                        contextIsolation: true,
                        nodeIntegration: false,
                        sandbox: true,
                        ...popupPartition ? {
                            partition: popupPartition
                        } : {
                            session: popupSession
                        },
                        webviewTag: false
                    }
                }
            };
        });
        webContents.on('did-create-window', (childWindow, details)=>{
            const isSettingsWindow = navigationPolicy === 'application' && childWindow.webContents.session === external_electron_.session.defaultSession && this.settingsWindow.matchesOpenIntent(details.url, details.frameName);
            const isBrowserViewerWindow = (navigationPolicy === 'application' || navigationPolicy === 'settings') && childWindow.webContents.session === external_electron_.session.defaultSession && this.browserViewerWindow.matchesOpenIntent(details.url, details.frameName);
            const isArtifactWindow = childWindow.webContents.session === external_electron_.session.defaultSession && this.artifactWindows.matchesOpenIntent(details.url, details.frameName);
            const isBriefWindow = childWindow.webContents.session === external_electron_.session.defaultSession && isBriefWindowOpenAllowed(details.url, details.frameName, this.context.current.webOrigin);
            const isPaywallWindow = (navigationPolicy === 'application' || navigationPolicy === 'settings') && PAYWALL_POPUP_WINDOW_NAMES.has(details.frameName) && isProductWindowOpenAllowed(details.url, details.frameName, this.context.current.webOrigin);
            if (isSettingsWindow && !this.settingsWindow.attach(childWindow, details.url)) {
                return;
            }
            if (isArtifactWindow && !this.artifactWindows.attach(childWindow, details.url, details.frameName)) {
                return;
            }
            // Native title bars already provide dragging; retaining the loading view would cover controls.
            const presentation = isArtifactWindow && this.configuration.platform === 'darwin' ? 'artifact' : isBriefWindow ? 'brief' : isPaywallWindow ? 'paywall' : 'default';
            if (!isSettingsWindow) {
                this.childWindowLoading.open(childWindow, {
                    initialUrl: details.url,
                    presentation,
                    waitForNonBlank: details.frameName === 'today_billing_management' && details.url === 'about:blank'
                });
            }
            if (isSettingsWindow) {
                const childContents = childWindow.webContents;
                this.trust.attach(childContents, (/* inlined export .ClientRuntimeSurface.SettingsPanel */"settings-panel"));
                this.trust.attachHttpSurface(childContents, 'settings');
                childContents.on('destroyed', ()=>{
                    this.trust.detach(childContents);
                });
                this.configureWebContents(childWindow, 'settings');
                return;
            }
            if (isBrowserViewerWindow) {
                const childContents = childWindow.webContents;
                this.browserViewerWindow.attach(childWindow, details.url);
                this.trust.attach(childContents, (/* inlined export .ClientRuntimeSurface.BrowserViewer */"browser-viewer"));
                this.trust.attachHttpSurface(childContents, 'browser-viewer');
                childContents.on('destroyed', ()=>{
                    this.trust.detach(childContents);
                });
                this.configureWebContents(childWindow, 'browser-viewer');
                return;
            }
            if (isArtifactWindow || isBriefWindow) {
                const childContents = childWindow.webContents;
                this.trust.attachHttpSurface(childContents, isArtifactWindow ? 'artifact' : 'brief');
                childContents.on('destroyed', ()=>{
                    this.trust.detach(childContents);
                });
            }
            if (isArtifactWindow) {
                this.configureWebContents(childWindow, 'artifact');
                return;
            }
            if (isBriefWindow) {
                this.configureWebContents(childWindow, 'brief');
                return;
            }
            this.configureWindow(childWindow, 'popup');
        });
    }
    isOAuthCallback(url, navigationPolicy) {
        if (navigationPolicy !== 'popup') {
            return false;
        }
        const { buildEnvironment, releaseRegion } = this.configuration.current;
        const scheme = resolveDesktopDeepLinkScheme(buildEnvironment, releaseRegion);
        return isDesktopOAuthCallbackUrl(url, scheme);
    }
    isNavigationAllowed(url, navigationPolicy) {
        if (isTodayDemoSceneUrl(url)) {
            return false;
        }
        if (navigationPolicy === 'browser-viewer') {
            return this.browserViewerWindow.matches(url);
        }
        if (navigationPolicy === 'settings') {
            return this.settingsWindow.matches(url);
        }
        if (navigationPolicy === 'artifact') {
            return this.artifactWindows.matches(url);
        }
        return isNavigationAllowed(url, navigationPolicy, this.context.current.webOrigin);
    }
    isWindowOpenAllowed(url, navigationPolicy) {
        if (navigationPolicy === 'browser-viewer') {
            return this.browserViewerWindow.matches(url);
        }
        if (navigationPolicy === 'artifact') {
            return this.artifactWindows.matches(url);
        }
        return isWindowOpenAllowed(url, navigationPolicy, this.context.current.webOrigin);
    }
    get localWebOrigin() {
        const { webOrigin } = this.context.current;
        if (isLocalWebOrigin(webOrigin)) {
            return webOrigin;
        }
        return undefined;
    }
}
__decorate([
    inject(ShellBrowserViewerWindow),
    __metadata("design:type", typeof ShellBrowserViewerWindow === "undefined" ? Object : ShellBrowserViewerWindow)
], ShellSecurity.prototype, "browserViewerWindow", void 0);
__decorate([
    inject(ShellSettingsWindow),
    __metadata("design:type", typeof ShellSettingsWindow === "undefined" ? Object : ShellSettingsWindow)
], ShellSecurity.prototype, "settingsWindow", void 0);
__decorate([
    inject(DesktopWebRuntime),
    __metadata("design:type", typeof DesktopWebRuntime === "undefined" ? Object : DesktopWebRuntime)
], ShellSecurity.prototype, "webRuntime", void 0);
__decorate([
    inject(ShellBusinessLicenseWindow),
    __metadata("design:type", typeof ShellBusinessLicenseWindow === "undefined" ? Object : ShellBusinessLicenseWindow)
], ShellSecurity.prototype, "businessLicenseWindow", void 0);
__decorate([
    inject(ShellArtifactWindows),
    __metadata("design:type", typeof ShellArtifactWindows === "undefined" ? Object : ShellArtifactWindows)
], ShellSecurity.prototype, "artifactWindows", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellSecurity.prototype, "configuration", void 0);
__decorate([
    inject(ShellChildWindowLoading),
    __metadata("design:type", typeof ShellChildWindowLoading === "undefined" ? Object : ShellChildWindowLoading)
], ShellSecurity.prototype, "childWindowLoading", void 0);
__decorate([
    inject(ShellExternalBrowser),
    __metadata("design:type", typeof ShellExternalBrowser === "undefined" ? Object : ShellExternalBrowser)
], ShellSecurity.prototype, "externalBrowser", void 0);
__decorate([
    inject(ShellRequestHeaders),
    __metadata("design:type", typeof ShellRequestHeaders === "undefined" ? Object : ShellRequestHeaders)
], ShellSecurity.prototype, "requestHeaders", void 0);
__decorate([
    inject(ShellWebContentsTrust),
    __metadata("design:type", typeof ShellWebContentsTrust === "undefined" ? Object : ShellWebContentsTrust)
], ShellSecurity.prototype, "trust", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellSecurity.prototype, "context", void 0);
ShellSecurity = __decorate([
    injectable()
], ShellSecurity);

;

export { POPUP_PARTITION_PREFIX, ShellSecurity };
