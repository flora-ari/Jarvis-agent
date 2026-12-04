import { ShortcutShellItem } from '../base/shortcut/index';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { MACOS_QUICK_CHAT_BINDING } from './consts';
import { NON_MACOS_QUICK_CHAT_BINDING } from './consts';
import { SHORTCUT_SHELL_ITEM } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';









class QuickChatShortcut extends ShortcutShellItem {
    isEnabled(platform) {
        return platform === cpi_SystemPlatform.MacOS || platform === cpi_SystemPlatform.Windows || platform === cpi_SystemPlatform.Linux;
    }
    getDefaultBinding(platform) {
        if (platform === cpi_SystemPlatform.MacOS) {
            return MACOS_QUICK_CHAT_BINDING;
        }
        return NON_MACOS_QUICK_CHAT_BINDING;
    }
    constructor(...args){
        super(...args), this.priority = 300, this.id = (/* inlined export .WellKnownShortcutId.QuickChat */"quick-chat"), this.scope = (/* inlined export .ShortcutScope.Global */"global");
    }
}
QuickChatShortcut = __decorate([
    provide(SHORTCUT_SHELL_ITEM),
    injectable()
], QuickChatShortcut);

;

export { QuickChatShortcut };
