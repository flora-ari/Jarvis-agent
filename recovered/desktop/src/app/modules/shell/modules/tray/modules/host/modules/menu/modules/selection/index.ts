import { RESET_ALL_DATA_ACTION_ID } from '../../consts';
import { UPLOAD_LOCAL_LOGS_ACTION_ID } from '../../consts';
import { CHECK_FOR_UPDATES_ACTION_ID } from '../../consts';
import { OPEN_DEBUG_PANEL_ACTION_ID } from '../../consts';
import { OPEN_MAIN_ACTION_ID } from '../../consts';
import { OPEN_SETTINGS_ACTION_ID } from '../../consts';
import { SELECT_DEVELOPMENT_ENVIRONMENT_ACTION_ID } from '../../consts';
import { SELECT_PRODUCTION_ENVIRONMENT_ACTION_ID } from '../../consts';
import { TOGGLE_QUICK_CHAT_ACTION_ID } from '../../consts';
import { ShellTrayActions } from '../../../../../actions/index';
import { ShellTrayEnvironmentSelection } from './modules/environment/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellTrayMenuSelection {
    perform(actionId) {
        switch(actionId){
            case RESET_ALL_DATA_ACTION_ID:
                {
                    this.actions.resetAllData();
                    return;
                }
            case UPLOAD_LOCAL_LOGS_ACTION_ID:
                {
                    this.actions.uploadLocalLogs();
                    return;
                }
            case CHECK_FOR_UPDATES_ACTION_ID:
                {
                    this.actions.checkForUpdates();
                    return;
                }
            case OPEN_DEBUG_PANEL_ACTION_ID:
                {
                    this.actions.openDebugPanel();
                    return;
                }
            case OPEN_MAIN_ACTION_ID:
                {
                    this.actions.openMain();
                    return;
                }
            case OPEN_SETTINGS_ACTION_ID:
                {
                    this.actions.openSettings();
                    return;
                }
            case (/* inlined export .QUIT_ACTION_ID */"quit"):
                {
                    this.actions.quit();
                    return;
                }
            case SELECT_DEVELOPMENT_ENVIRONMENT_ACTION_ID:
                {
                    this.environment.selectDevelopment();
                    return;
                }
            case SELECT_PRODUCTION_ENVIRONMENT_ACTION_ID:
                {
                    this.environment.selectProduction();
                    return;
                }
            case TOGGLE_QUICK_CHAT_ACTION_ID:
                {
                    this.actions.toggleQuickChat();
                }
        }
    }
}
__decorate([
    inject(ShellTrayActions),
    __metadata("design:type", typeof ShellTrayActions === "undefined" ? Object : ShellTrayActions)
], ShellTrayMenuSelection.prototype, "actions", void 0);
__decorate([
    inject(ShellTrayEnvironmentSelection),
    __metadata("design:type", typeof ShellTrayEnvironmentSelection === "undefined" ? Object : ShellTrayEnvironmentSelection)
], ShellTrayMenuSelection.prototype, "environment", void 0);
ShellTrayMenuSelection = __decorate([
    injectable()
], ShellTrayMenuSelection);

;

export { ShellTrayMenuSelection };
