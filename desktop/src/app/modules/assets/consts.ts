
const WINDOW_CHROME_RESOURCE_NAME = 'today-window-chrome.node';
const CREDENTIAL_KEY_STORE_RESOURCE_NAME = 'today-credential-key-store.node';
const TOOL_CATALOG_CLIENT_PLATFORMS = {
    darwin: 'macos',
    linux: 'linux',
    win32: 'windows'
};
const TOOL_CATALOG_VERSION_PATTERN = /^sha256:[0-9a-f]{64}$/u;

;

export { WINDOW_CHROME_RESOURCE_NAME, CREDENTIAL_KEY_STORE_RESOURCE_NAME, TOOL_CATALOG_CLIENT_PLATFORMS, TOOL_CATALOG_VERSION_PATTERN };
