import { CHILD_WINDOW_LOADING_PARTITION } from './consts';
import { CHILD_WINDOW_LOADING_BACKGROUND_COLOR } from './consts';
import { toChildWindowDragBounds } from './utils';
import { toChildWindowLoadingBounds } from './utils';
import { hasPersistentChildWindowDragRegion } from './utils';
import { toChildWindowDragReadyScript } from './utils';
import { CHILD_WINDOW_DRAG_TRANSPARENT_COLOR } from './consts';
import { toChildWindowContentReadyScript } from './utils';
import { isPendingChildWindowUrl } from './utils';
import { CHILD_WINDOW_PAYWALL_INSET_STYLES } from './consts';
import { CHILD_WINDOW_PAINT_BARRIER_SCRIPT } from './consts';
import { CHILD_WINDOW_LOADING_READY_SCRIPT } from './consts';
import { DesktopAssets } from '../../../../../assets/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class ShellChildWindowLoading {
    open(window, options) {
        window.hide();
        const loadingView = new external_electron_.WebContentsView({
            webPreferences: {
                backgroundThrottling: false,
                contextIsolation: true,
                nodeIntegration: false,
                partition: CHILD_WINDOW_LOADING_PARTITION,
                sandbox: true,
                transparent: true,
                webviewTag: false
            }
        });
        const loadingContents = loadingView.webContents;
        const parentView = window.contentView;
        const targetContents = window.webContents;
        const targetBackgroundThrottling = targetContents.backgroundThrottling;
        let resolveReady = ()=>{};
        const ready = new Promise((resolve)=>{
            resolveReady = resolve;
        });
        let revealRequested = !options.deferReveal;
        let contentReady = false;
        let disposed = false;
        let loadingComplete = false;
        let loadingReady = false;
        let targetTracking = true;
        let targetLoadReady = false;
        let targetPaintRequest = 0;
        let targetPresentationReady = Promise.resolve();
        loadingView.setBackgroundColor(options.backgroundColor ?? CHILD_WINDOW_LOADING_BACKGROUND_COLOR);
        targetContents.backgroundThrottling = false;
        const resizeLoadingView = ()=>{
            const parentBounds = parentView.getBounds();
            const bounds = loadingComplete ? toChildWindowDragBounds(parentBounds, options.presentation) : toChildWindowLoadingBounds(parentBounds);
            loadingView.setBounds(bounds);
        };
        const removeLoadingView = ()=>{
            if (!window.isDestroyed()) {
                parentView.removeChildView(loadingView);
            }
            if (!loadingContents.isDestroyed()) {
                loadingContents.close();
            }
        };
        const stopTargetTracking = ()=>{
            if (!targetTracking) {
                return;
            }
            targetTracking = false;
            targetContents.off('did-fail-load', handleTargetLoadFailure);
            targetContents.off('did-start-navigation', handleTargetNavigationStarted);
            targetContents.off('did-stop-loading', handleTargetLoadStopped);
            if (!targetContents.isDestroyed()) {
                targetContents.backgroundThrottling = targetBackgroundThrottling;
            }
        };
        const dispose = ()=>{
            if (disposed) {
                return;
            }
            disposed = true;
            window.off('closed', handleWindowClosed);
            parentView.off('bounds-changed', resizeLoadingView);
            targetContents.off('dom-ready', handleTargetDocumentReady);
            stopTargetTracking();
            removeLoadingView();
        };
        const reveal = ()=>{
            revealRequested = true;
            if (contentReady || !disposed && loadingReady) {
                this.reveal(window);
            }
        };
        const markReady = ()=>{
            contentReady = true;
            resolveReady();
            if (revealRequested) {
                reveal();
            }
        };
        const completeLoading = async (request)=>{
            if (disposed || request !== targetPaintRequest || !targetLoadReady) {
                return;
            }
            if (!hasPersistentChildWindowDragRegion(options.presentation)) {
                dispose();
                markReady();
                return;
            }
            loadingComplete = true;
            stopTargetTracking();
            try {
                await loadingContents.executeJavaScript(toChildWindowDragReadyScript());
            } catch (error) {
                if (disposed) {
                    return;
                }
                console.error('[desktop] failed to activate child window drag region', error);
                dispose();
                if (!window.isDestroyed()) {
                    window.destroy();
                }
                return;
            }
            if (disposed) {
                return;
            }
            loadingView.setBackgroundColor(CHILD_WINDOW_DRAG_TRANSPARENT_COLOR);
            resizeLoadingView();
            markReady();
        };
        const waitForTargetPaint = async (request)=>{
            try {
                await targetPresentationReady;
                if (options.readySelector) {
                    await targetContents.executeJavaScript(toChildWindowContentReadyScript(options.readySelector));
                }
                await this.waitForPaint(targetContents);
            } catch (error) {
                if (disposed || request !== targetPaintRequest || !targetLoadReady) {
                    return;
                }
                console.error('[desktop] failed to wait for child window paint', error);
                return;
            }
            if (disposed || request !== targetPaintRequest || !targetLoadReady) {
                return;
            }
            await completeLoading(request);
        };
        const revealTargetWhenReady = ()=>{
            if (disposed || !targetLoadReady) {
                return;
            }
            if (!loadingReady) {
                return;
            }
            targetPaintRequest += 1;
            waitForTargetPaint(targetPaintRequest);
        };
        const reconcileTargetLoad = (url = targetContents.getURL())=>{
            targetLoadReady = !targetContents.isLoadingMainFrame() && !isPendingChildWindowUrl(url, options);
            revealTargetWhenReady();
        };
        const handleTargetLoadStopped = ()=>{
            reconcileTargetLoad();
        };
        const handleTargetDocumentReady = ()=>{
            targetPresentationReady = this.applyPaywallInsets(targetContents);
        };
        const handleTargetNavigationStarted = (details)=>{
            if (!details.isMainFrame || details.isSameDocument) {
                return;
            }
            targetLoadReady = false;
            targetPaintRequest += 1;
        };
        const handleTargetLoadFailure = (_event, errorCode, _errorDescription, validatedUrl, isMainFrame)=>{
            if (!isMainFrame) {
                return;
            }
            if (errorCode === -3) {
                reconcileTargetLoad();
                return;
            }
            reconcileTargetLoad(validatedUrl);
        };
        const handleWindowClosed = ()=>{
            dispose();
        };
        const loadLoadingView = async ()=>{
            try {
                await loadingContents.loadFile(this.assets.childWindowLoadingPagePath);
                if (options.backgroundColor) {
                    await loadingContents.insertCSS(`html, body { background-color: ${options.backgroundColor} !important; }`);
                }
                await this.waitForLoadingDocument(loadingContents);
            } catch (error) {
                if (disposed) {
                    return;
                }
                console.error('[desktop] failed to load child window loading view', error);
                dispose();
                if (!window.isDestroyed()) {
                    window.destroy();
                }
                return;
            }
            if (disposed) {
                return;
            }
            loadingReady = true;
            if (revealRequested) {
                reveal();
            }
            revealTargetWhenReady();
        };
        loadingContents.setWindowOpenHandler(()=>({
                action: 'deny'
            }));
        parentView.addChildView(loadingView);
        resizeLoadingView();
        parentView.on('bounds-changed', resizeLoadingView);
        window.once('closed', handleWindowClosed);
        targetContents.on('did-fail-load', handleTargetLoadFailure);
        targetContents.on('did-start-navigation', handleTargetNavigationStarted);
        targetContents.on('did-stop-loading', handleTargetLoadStopped);
        if (options.presentation === 'paywall') {
            targetContents.on('dom-ready', handleTargetDocumentReady);
            if (!targetContents.isLoadingMainFrame()) {
                handleTargetDocumentReady();
            }
        }
        reconcileTargetLoad();
        loadLoadingView();
        return {
            ready,
            reveal
        };
    }
    async applyPaywallInsets(webContents) {
        try {
            await webContents.insertCSS(CHILD_WINDOW_PAYWALL_INSET_STYLES, {
                cssOrigin: 'user'
            });
        } catch (error) {
            if (webContents.isDestroyed()) {
                return;
            }
            console.error('[desktop] failed to apply child paywall insets', error);
        }
    }
    async waitForPaint(webContents) {
        await webContents.executeJavaScript(CHILD_WINDOW_PAINT_BARRIER_SCRIPT);
    }
    async waitForLoadingDocument(webContents) {
        await webContents.executeJavaScript(CHILD_WINDOW_LOADING_READY_SCRIPT);
    }
    reveal(window) {
        if (window.isDestroyed() || window.isVisible()) {
            return;
        }
        window.show();
        window.focus();
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellChildWindowLoading.prototype, "assets", void 0);
ShellChildWindowLoading = __decorate([
    injectable()
], ShellChildWindowLoading);

;

export { ShellChildWindowLoading };
