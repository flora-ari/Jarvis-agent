import { ShortcutShellItem } from '../base/shortcut/index';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { MACOS_OPEN_SETTINGS_BINDING } from './consts';
import { NON_MACOS_OPEN_SETTINGS_BINDING } from './consts';
import { SHORTCUT_SHELL_ITEM } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';









class OpenSettingsShortcut extends ShortcutShellItem {
    isEnabled(platform) {
        return platform === cpi_SystemPlatform.MacOS || platform === cpi_SystemPlatform.Windows || platform === cpi_SystemPlatform.Linux;
    }
    getDefaultBinding(platform) {
        if (platform === cpi_SystemPlatform.MacOS) {
            return MACOS_OPEN_SETTINGS_BINDING;
        }
        return NON_MACOS_OPEN_SETTINGS_BINDING;
    }
    constructor(...args){
        super(...args), this.priority = 400, this.customizable = false, this.id = (/* inlined export .WellKnownShortcutId.OpenSettings */"open-settings"), this.scope = (/* inlined export .ShortcutScope.Foreground */"foreground");
    }
}
OpenSettingsShortcut = __decorate([
    provide(SHORTCUT_SHELL_ITEM),
    injectable()
], OpenSettingsShortcut);

;

export { OpenSettingsShortcut };
