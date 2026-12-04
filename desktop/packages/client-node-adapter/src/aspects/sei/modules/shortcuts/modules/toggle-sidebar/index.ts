import { ShortcutShellItem } from '../base/shortcut/index';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { MACOS_TOGGLE_SIDEBAR_BINDING } from './consts';
import { NON_MACOS_TOGGLE_SIDEBAR_BINDING } from './consts';
import { SHORTCUT_SHELL_ITEM } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';









class ToggleSidebarShortcut extends ShortcutShellItem {
    isEnabled(platform) {
        return platform === cpi_SystemPlatform.MacOS || platform === cpi_SystemPlatform.Windows || platform === cpi_SystemPlatform.Linux;
    }
    getDefaultBinding(platform) {
        if (platform === cpi_SystemPlatform.MacOS) {
            return MACOS_TOGGLE_SIDEBAR_BINDING;
        }
        return NON_MACOS_TOGGLE_SIDEBAR_BINDING;
    }
    constructor(...args){
        super(...args), this.priority = 200, this.id = (/* inlined export .WellKnownShortcutId.ToggleSidebar */"toggle-sidebar"), this.scope = (/* inlined export .ShortcutScope.Foreground */"foreground");
    }
}
ToggleSidebarShortcut = __decorate([
    provide(SHORTCUT_SHELL_ITEM),
    injectable()
], ToggleSidebarShortcut);

;

export { ToggleSidebarShortcut };
