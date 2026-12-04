
const PLATFORM_HOST_RESOURCE_NAME = 'TodayWindowsPlatformHost.exe';
const PLATFORM_HOST_LOG_PREFIX = 'windows-platform-host';
const WINDOWS_PLATFORM_HOST_ENVIRONMENT_KEYS = [
    'SystemRoot',
    'WINDIR',
    'TEMP',
    'TMP',
    'PATH',
    'PATHEXT',
    'ComSpec',
    'PSModulePath',
    'USERPROFILE',
    'LOCALAPPDATA',
    'APPDATA',
    'PROGRAMDATA'
];

;

export { PLATFORM_HOST_RESOURCE_NAME, PLATFORM_HOST_LOG_PREFIX, WINDOWS_PLATFORM_HOST_ENVIRONMENT_KEYS };
