import { ShortcutShellItem } from '../base/shortcut/index';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { MACOS_CHAT_HISTORY_SEARCH_BINDING } from './consts';
import { NON_MACOS_CHAT_HISTORY_SEARCH_BINDING } from './consts';
import { SHORTCUT_SHELL_ITEM } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';









class ChatHistorySearchShortcut extends ShortcutShellItem {
    isEnabled(platform) {
        return platform === cpi_SystemPlatform.MacOS || platform === cpi_SystemPlatform.Windows || platform === cpi_SystemPlatform.Linux;
    }
    getDefaultBinding(platform) {
        if (platform === cpi_SystemPlatform.MacOS) {
            return MACOS_CHAT_HISTORY_SEARCH_BINDING;
        }
        return NON_MACOS_CHAT_HISTORY_SEARCH_BINDING;
    }
    constructor(...args){
        super(...args), this.priority = 100, this.id = (/* inlined export .WellKnownShortcutId.ChatHistorySearch */"chat-history-search"), this.scope = (/* inlined export .ShortcutScope.Foreground */"foreground");
    }
}
ChatHistorySearchShortcut = __decorate([
    provide(SHORTCUT_SHELL_ITEM),
    injectable()
], ChatHistorySearchShortcut);

;

export { ChatHistorySearchShortcut };
