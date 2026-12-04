import { ShortcutShellItem } from '../base/shortcut/index';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { SHORTCUT_SHELL_ITEM } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ToggleSpeechBroadcastShortcut extends ShortcutShellItem {
    isEnabled(platform) {
        return platform === cpi_SystemPlatform.MacOS || platform === cpi_SystemPlatform.Windows || platform === cpi_SystemPlatform.Linux;
    }
    getDefaultBinding(platform) {
        return platform === cpi_SystemPlatform.MacOS ? {
            code: 'KeyS',
            modifiers: [
                (/* inlined export .ShortcutModifier.Alt */"alt"),
                (/* inlined export .ShortcutModifier.Meta */"meta")
            ]
        } : {
            code: 'KeyS',
            modifiers: [
                (/* inlined export .ShortcutModifier.Control */"control")
            ]
        };
    }
    constructor(...args){
        super(...args), this.priority = 500, this.id = (/* inlined export .WellKnownShortcutId.ToggleSpeechBroadcast */"toggle-speech-broadcast"), this.scope = (/* inlined export .ShortcutScope.Foreground */"foreground");
    }
}
ToggleSpeechBroadcastShortcut = __decorate([
    provide(SHORTCUT_SHELL_ITEM),
    injectable()
], ToggleSpeechBroadcastShortcut);

;

export { ToggleSpeechBroadcastShortcut };
