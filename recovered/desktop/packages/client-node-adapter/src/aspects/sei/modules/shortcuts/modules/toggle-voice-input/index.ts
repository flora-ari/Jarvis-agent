import { ShortcutShellItem } from '../base/shortcut/index';
import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';
import { SHORTCUT_SHELL_ITEM } from '../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ToggleVoiceInputShortcut extends ShortcutShellItem {
    isEnabled(platform) {
        return platform === cpi_SystemPlatform.MacOS || platform === cpi_SystemPlatform.Windows || platform === cpi_SystemPlatform.Linux;
    }
    getDefaultBinding(platform) {
        return platform === cpi_SystemPlatform.MacOS ? {
            kind: (/* inlined export .ShortcutBindingKind.ModifierCombination */"modifier-combination"),
            modifiers: [
                (/* inlined export .ShortcutModifier.Control */"control"),
                (/* inlined export .ShortcutModifier.Alt */"alt")
            ]
        } : {
            code: 'Space',
            modifiers: [
                (/* inlined export .ShortcutModifier.Control */"control"),
                (/* inlined export .ShortcutModifier.Shift */"shift")
            ]
        };
    }
    constructor(...args){
        super(...args), this.priority = 600, this.id = (/* inlined export .WellKnownShortcutId.ToggleVoiceInput */"toggle-voice-input"), this.scope = (/* inlined export .ShortcutScope.Foreground */"foreground");
    }
}
ToggleVoiceInputShortcut = __decorate([
    provide(SHORTCUT_SHELL_ITEM),
    injectable()
], ToggleVoiceInputShortcut);

;

export { ToggleVoiceInputShortcut };
