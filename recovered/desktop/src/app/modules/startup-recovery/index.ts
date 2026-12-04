import { windowsUpdateTrial } from '../../../utils/windows-update-trial';
import { LaunchError } from '../../../utils/error/index';
import { getDesktopText } from '../../../modules/error-page/copy';
import { showApplicationDock } from '../../../utils/application-dock/index';
import * as external_electron_ from 'electron';








class DesktopStartupRecovery {
    constructor(crashMonitor){
        this.crashMonitor = crashMonitor;
        this.background = false;
    }
    get isBackgroundCompletion() {
        return this.background;
    }
    /** Attached only by a failed, locked Windows profile after Native shutdown has started. */ attachBackgroundCompletion(action, hideShell) {
        this.backgroundCompletion = action;
        this.hideShell = hideShell;
    }
    attachLaunchAttemptId(attemptId) {
        if (attemptId.length === 36 && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(attemptId)) {
            this.launchAttemptId = attemptId;
        }
    }
    attachReset(action) {
        this.reset = action;
    }
    async show(error) {
        if (windowsUpdateTrial()) {
            // The installer owns rollback and displays the failure over the working
            // version. Release the single-instance lock so it can open immediately.
            this.crashMonitor?.markHandledExit();
            external_electron_.app.exit(1);
            return;
        }
        let locale;
        let resetting = false;
        try {
            locale = external_electron_.app.isReady() ? external_electron_.app.getLocale() : external_electron_.app.getPreferredSystemLanguages()[0];
            const launchError = new LaunchError(error, locale, {
                platform: process.platform
            });
            const reset = this.reset;
            const buttons = [
                getDesktopText('desktop.errors.quit', locale)
            ];
            if (reset) {
                buttons.push(getDesktopText('desktop.errors.resetApp', locale));
            }
            await external_electron_.app.whenReady();
            // 初始化可能早于 Shell readiness 失败，错误对话框也必须有可切回的主 App。
            await showApplicationDock(external_electron_.app);
            const { response } = await external_electron_.dialog.showMessageBox({
                type: 'error',
                title: launchError.title,
                message: launchError.title,
                detail: this.withDiagnosticReference(reset ? launchError.detail : launchError.message, locale),
                buttons,
                defaultId: 0,
                cancelId: 0,
                noLink: true
            });
            if (response === 1 && reset) {
                resetting = true;
                if (await reset()) {
                    return;
                }
            }
        } catch  {
            try {
                external_electron_.dialog.showErrorBox(getDesktopText(resetting ? 'desktop.errors.resetTitle' : 'desktop.errors.startTitle', locale), this.withDiagnosticReference(getDesktopText(resetting ? 'desktop.errors.resetFailed' : 'desktop.errors.startFailed', locale), locale));
            } catch  {
            // A failed native dialog must not leave a partially initialized process running.
            }
        }
        await this.finishAfterClose();
    }
    async finishAfterClose() {
        const completion = this.backgroundCompletion;
        if (!completion) {
            this.crashMonitor?.markHandledExit();
            external_electron_.app.exit(1);
            return;
        }
        this.background = true;
        // Retain this profile's single-instance lock until delivery or the hard deadline.
        external_electron_.app.on('window-all-closed', ()=>{});
        external_electron_.app.on('before-quit', (event)=>event.preventDefault());
        external_electron_.app.on('browser-window-created', (_event, window)=>this.hideWindow(window));
        try {
            this.hideShell?.();
        } catch  {
        // A partially initialized Shell cannot prevent the native windows from being hidden.
        }
        for (const window of external_electron_.BrowserWindow.getAllWindows()){
            this.hideWindow(window);
        }
        console.info('[desktop] startup diagnostics continuing in background');
        let deadline;
        try {
            await Promise.race([
                Promise.resolve().then(completion),
                new Promise((resolve)=>{
                    deadline = setTimeout(resolve, (/* inlined export .STARTUP_BACKGROUND_COMPLETION_TIMEOUT_MS */720000));
                })
            ]);
        } catch  {
        // Persisted diagnostics remain replayable after a delivery failure.
        } finally{
            clearTimeout(deadline);
            this.crashMonitor?.markHandledExit();
            external_electron_.app.exit(1);
        }
    }
    hideWindow(window) {
        try {
            if (window.isDestroyed()) {
                return;
            }
            window.setSkipTaskbar(true);
            window.hide();
            window.on('show', ()=>{
                if (!window.isDestroyed()) {
                    window.hide();
                }
            });
        } catch  {
        // A concurrently destroyed native window needs no further cleanup.
        }
    }
    withDiagnosticReference(message, locale) {
        if (!this.launchAttemptId) {
            return message;
        }
        return `${message}\n\n${getDesktopText('desktop.errors.diagnosticReference', locale)} ${this.launchAttemptId}`;
    }
}

;

export { DesktopStartupRecovery };
