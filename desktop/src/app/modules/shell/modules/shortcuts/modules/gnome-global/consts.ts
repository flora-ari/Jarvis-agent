
const SHORTCUT_ACTIVATION_ARGUMENT = '--shortcut-activation';
const MEDIA_KEYS_SCHEMA = 'org.gnome.settings-daemon.plugins.media-keys';
const CUSTOM_SHORTCUT_SCHEMA = `${MEDIA_KEYS_SCHEMA}.custom-keybinding`;
const CUSTOM_SHORTCUT_ROOT = '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/';
const GNOME_SHORTCUT_SCHEMAS = [
    MEDIA_KEYS_SCHEMA,
    'org.gnome.desktop.wm.keybindings',
    'org.gnome.shell.keybindings',
    'org.gnome.mutter.keybindings',
    'org.gnome.mutter.wayland.keybindings'
];

;

export { SHORTCUT_ACTIVATION_ARGUMENT, MEDIA_KEYS_SCHEMA, CUSTOM_SHORTCUT_SCHEMA, CUSTOM_SHORTCUT_ROOT, GNOME_SHORTCUT_SCHEMAS };
