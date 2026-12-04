import { signalWindowsUpdateTrialReady } from '../../../../../../../../../utils/windows-update-trial';
import { describeStartupError } from './utils';
import { DesktopAssets } from '../../../../../../../assets/index';
import { ShellMainWindowHost } from '../host/index';
import { ShellDiagnostics } from '../../../../../diagnostics/index';
import { DesktopStartupLifecycle } from '../../../../../../../startup-diagnostics/lifecycle';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';











const escapeHtml = (value)=>value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const buildInlineRecoveryPageUrl = (description)=>{
    const safeDescription = escapeHtml(description);
    const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Today</title>' + '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' + 'background:#f7f6f2;color:#1e1e1e;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;}' + 'main{max-width:420px;padding:32px;text-align:center;}h1{font-size:18px;font-weight:600;margin:0 0 12px;}' + 'p{font-size:13px;line-height:1.6;color:rgba(0,0,0,0.64);margin:0;}</style></head>' + `<body><main><h1>Unable to load Today</h1><p>${safeDescription}</p></main></body></html>`;
    return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
};
const observeRendererCrash = (window)=>{
    let crashed = false;
    const pendingResolvers = new Set();
    const contents = window.webContents;
    const handleGone = ()=>{
        crashed = true;
        for (const resolve of pendingResolvers){
            resolve(true);
        }
        pendingResolvers.clear();
    };
    const hasEventSource = typeof contents?.on === 'function';
    contents?.on?.('render-process-gone', handleGone);
    const hasCrashed = ()=>crashed || Boolean(contents?.isCrashed?.());
    return {
        hasCrashed,
        waitForPendingCrash: async (timeoutMs = 50)=>{
            if (hasCrashed()) {
                return true;
            }
            if (!hasEventSource) {
                return false;
            }
            // In Electron/Chromium, loadURL() can reject with ERR_FAILED one turn before
            // RenderProcessHost delivers `render-process-gone` to JS listeners.
            return await new Promise((resolve)=>{
                const timer = setTimeout(()=>{
                    pendingResolvers.delete(onCrash);
                    resolve(hasCrashed());
                }, timeoutMs);
                const onCrash = (value)=>{
                    clearTimeout(timer);
                    resolve(value);
                };
                pendingResolvers.add(onCrash);
            });
        },
        dispose: ()=>{
            contents?.removeListener?.('render-process-gone', handleGone);
            for (const resolve of pendingResolvers){
                resolve(hasCrashed());
            }
            pendingResolvers.clear();
        }
    };
};
class ShellMainWindowNavigation {
    load(window, url) {
        const generation = this.begin();
        return this.runInitialNavigation(window, url, generation);
    }
    async loadRuntimeError(window, error) {
        const generation = this.begin();
        const crashObserver = observeRendererCrash(window);
        try {
            const recovery = await this.loadErrorPage(window, error, generation, crashObserver);
            const activeWindow = recovery.window;
            if (this.isCurrent(activeWindow, generation) && !activeWindow.isDestroyed()) {
                activeWindow.setLoadingAppearance(false);
                activeWindow.show();
                activeWindow.focus();
            }
        } finally{
            crashObserver.dispose();
        }
        return false;
    }
    begin() {
        this.generation += 1;
        return this.generation;
    }
    isCurrent(window, generation) {
        return this.host.current === window && this.generation === generation;
    }
    async runInitialNavigation(window, url, generation) {
        const active = {
            window
        };
        try {
            return await this.performInitialNavigation(active, url, generation);
        } catch  {
            if (!this.isCurrent(active.window, generation)) {
                return false;
            }
            this.diagnostics.reportFault('desktop_main_window_navigation_failed');
            this.startupLifecycle?.notifyStartupPageFailed();
            return false;
        }
    }
    async performInitialNavigation(active, url, generation) {
        let wasShownDuringLoading = false;
        let webPageLoaded = false;
        let offlinePageLoaded = false;
        let errorPageFailed = false;
        let crashObserver = observeRendererCrash(active.window);
        try {
            const translucent = active.window.setLoadingAppearance(true);
            if (translucent) {
                await active.window.loadFile(this.assets.loadingPagePath, {
                    query: {
                        translucent: 'true'
                    }
                });
            } else {
                await active.window.loadFile(this.assets.loadingPagePath);
            }
            if (!this.isCurrent(active.window, generation)) {
                return false;
            }
            active.window.show();
            active.window.focus();
            wasShownDuringLoading = true;
            await active.window.loadURL(url);
            if (!this.isCurrent(active.window, generation)) {
                return false;
            }
            webPageLoaded = true;
        } catch (error) {
            if (!this.isCurrent(active.window, generation)) {
                return false;
            }
            console.error('[desktop] failed to load app page', error);
            const rendererCrashed = await crashObserver.waitForPendingCrash();
            if (!this.isCurrent(active.window, generation)) {
                return false;
            }
            if (rendererCrashed && typeof this.host.recreate === 'function') {
                this.diagnostics.record?.('desktop_startup_renderer_crash_recovery', {
                    phase: wasShownDuringLoading ? 'app_url' : 'loading_page'
                });
                crashObserver.dispose();
                active.window = this.host.recreate();
                crashObserver = observeRendererCrash(active.window);
                wasShownDuringLoading = false;
                try {
                    active.window.setLoadingAppearance(false);
                    active.window.show();
                    active.window.focus();
                    wasShownDuringLoading = true;
                    await active.window.loadURL(url);
                    if (!this.isCurrent(active.window, generation)) {
                        return false;
                    }
                    webPageLoaded = true;
                } catch (retryError) {
                    if (!this.isCurrent(active.window, generation)) {
                        return false;
                    }
                    console.error('[desktop] failed to reload app page after renderer crash', retryError);
                    const recovery = await this.loadErrorPage(active.window, retryError, generation, crashObserver, true);
                    active.window = recovery.window;
                    offlinePageLoaded = recovery.loaded;
                    errorPageFailed = !offlinePageLoaded;
                }
            } else {
                const recovery = await this.loadErrorPage(active.window, error, generation, crashObserver, false);
                active.window = recovery.window;
                offlinePageLoaded = recovery.loaded;
                errorPageFailed = !offlinePageLoaded;
            }
        } finally{
            crashObserver.dispose();
            if (this.isCurrent(active.window, generation) && !active.window.isDestroyed()) {
                active.window.setLoadingAppearance(false);
            }
        }
        if (!wasShownDuringLoading && !errorPageFailed && this.isCurrent(active.window, generation)) {
            active.window.show();
            active.window.focus();
        }
        if ((webPageLoaded || offlinePageLoaded) && this.isCurrent(active.window, generation)) {
            void signalWindowsUpdateTrialReady(active.window);
        }
        return webPageLoaded;
    }
    async loadErrorPage(window, error, generation, crashObserver, alreadyRecreated = false) {
        if (!this.isCurrent(window, generation)) {
            return {
                loaded: false,
                window
            };
        }
        const description = describeStartupError(error);
        try {
            await window.loadFile(this.assets.errorPagePath, {
                query: {
                    desc: description
                }
            });
            return {
                loaded: true,
                window
            };
        } catch  {
            if (!this.isCurrent(window, generation)) {
                return {
                    loaded: false,
                    window
                };
            }
            if (await crashObserver.waitForPendingCrash()) {
                if (!this.isCurrent(window, generation)) {
                    return {
                        loaded: false,
                        window
                    };
                }
                let recoveryWindow = window;
                if (!alreadyRecreated && typeof this.host.recreate === 'function') {
                    this.diagnostics.record?.('desktop_startup_error_page_renderer_recovery', {});
                    recoveryWindow = this.host.recreate();
                    try {
                        await recoveryWindow.loadFile(this.assets.errorPagePath, {
                            query: {
                                desc: description
                            }
                        });
                        return {
                            loaded: true,
                            window: recoveryWindow
                        };
                    } catch  {
                        if (!this.isCurrent(recoveryWindow, generation)) {
                            return {
                                loaded: false,
                                window: recoveryWindow
                            };
                        }
                    }
                }
                try {
                    await recoveryWindow.loadURL(buildInlineRecoveryPageUrl(description));
                    return {
                        loaded: true,
                        window: recoveryWindow
                    };
                } catch  {
                // Fall through to report startup error page failure.
                }
                if (this.isCurrent(recoveryWindow, generation)) {
                    this.diagnostics.reportFault('desktop_startup_error_page_failed');
                    this.startupLifecycle?.notifyStartupPageFailed();
                }
                return {
                    loaded: false,
                    window: recoveryWindow
                };
            }
            if (this.isCurrent(window, generation)) {
                this.diagnostics.reportFault('desktop_startup_error_page_failed');
                this.startupLifecycle?.notifyStartupPageFailed();
            }
            return {
                loaded: false,
                window
            };
        }
    }
    constructor(){
        this.generation = 0;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellMainWindowNavigation.prototype, "assets", void 0);
__decorate([
    inject(ShellMainWindowHost),
    __metadata("design:type", typeof ShellMainWindowHost === "undefined" ? Object : ShellMainWindowHost)
], ShellMainWindowNavigation.prototype, "host", void 0);
__decorate([
    inject(ShellDiagnostics),
    __metadata("design:type", typeof ShellDiagnostics === "undefined" ? Object : ShellDiagnostics)
], ShellMainWindowNavigation.prototype, "diagnostics", void 0);
__decorate([
    inject(DesktopStartupLifecycle),
    optional_optional(),
    __metadata("design:type", typeof DesktopStartupLifecycle === "undefined" ? Object : DesktopStartupLifecycle)
], ShellMainWindowNavigation.prototype, "startupLifecycle", void 0);
ShellMainWindowNavigation = __decorate([
    injectable()
], ShellMainWindowNavigation);

;

export { escapeHtml, buildInlineRecoveryPageUrl, observeRendererCrash, ShellMainWindowNavigation };
