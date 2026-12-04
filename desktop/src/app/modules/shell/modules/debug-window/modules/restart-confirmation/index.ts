import * as external_electron_ from 'electron';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';





class ShellDebugRestartConfirmation {
    async confirm(window, options) {
        const { message, detail, restartLabel = 'Restart App', cancelLabel = 'Cancel' } = options;
        if (!window || window.isDestroyed()) {
            throw new Error('Debug window is unavailable');
        }
        const result = await external_electron_.dialog.showMessageBox(window, {
            buttons: [
                restartLabel,
                cancelLabel
            ],
            cancelId: 1,
            defaultId: 1,
            detail,
            message,
            noLink: true,
            type: 'warning'
        });
        return result.response === 0;
    }
}
ShellDebugRestartConfirmation = __decorate([
    injectable()
], ShellDebugRestartConfirmation);

;

export { ShellDebugRestartConfirmation };
