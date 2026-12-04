
const BROWSER_TARGET_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const BROWSER_CONNECTION_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const BROWSER_FRAME_MAX_BYTES = 9 * 1024 * 1024;
const BROWSER_COMMAND_MAX_BYTES = 64 * 1024;
const BROWSER_SOCKET_OPEN = 1;
const BROWSER_COMMANDS = new Set([
    'config',
    'ack',
    'keepalive',
    'control_acquire',
    'control_release',
    'automation_stop',
    'automation_resume',
    'input_mouse',
    'input_keyboard',
    'input_text',
    'tab_select',
    'tab_close',
    'tab_previews_get'
]);
const BROWSER_READONLY_COMMANDS = new Set([
    'config',
    'ack',
    'keepalive',
    'tab_previews_get'
]);

;

export { BROWSER_TARGET_PATTERN, BROWSER_CONNECTION_PATTERN, BROWSER_FRAME_MAX_BYTES, BROWSER_COMMAND_MAX_BYTES, BROWSER_SOCKET_OPEN, BROWSER_COMMANDS, BROWSER_READONLY_COMMANDS };
