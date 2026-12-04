

const MAC_SETTINGS_SHORTCUT = {
    code: 'Comma',
    modifiers: [
        (/* inlined export .ShortcutModifier.Meta */"meta")
    ]
};
const WINDOWS_SETTINGS_SHORTCUT = {
    code: 'Comma',
    modifiers: [
        (/* inlined export .ShortcutModifier.Control */"control")
    ]
};
/** macOS key-cap glyphs for the physical modifier keys a gesture can use. */ const MAC_MODIFIER_GLYPHS = {
    [(/* inlined export .ShortcutModifier.Control */"control")]: '⌃',
    [(/* inlined export .ShortcutModifier.Alt */"alt")]: '⌥',
    [(/* inlined export .ShortcutModifier.Shift */"shift")]: '⇧',
    [(/* inlined export .ShortcutModifier.Meta */"meta")]: '⌘'
};
const WINDOWS_MODIFIER_LABELS = {
    [(/* inlined export .ShortcutModifier.Control */"control")]: 'Ctrl',
    [(/* inlined export .ShortcutModifier.Alt */"alt")]: 'Alt',
    [(/* inlined export .ShortcutModifier.Shift */"shift")]: 'Shift',
    [(/* inlined export .ShortcutModifier.Meta */"meta")]: 'Win'
};

;

export { MAC_SETTINGS_SHORTCUT, WINDOWS_SETTINGS_SHORTCUT, MAC_MODIFIER_GLYPHS, WINDOWS_MODIFIER_LABELS };
