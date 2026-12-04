import { consts_DESKTOP_WEB_RUNTIME_PIPE_PREFIX as DESKTOP_WEB_RUNTIME_PIPE_PREFIX } from './consts';
import { consts_DESKTOP_WEB_RUNTIME_SOCKET_MAX_BYTES as DESKTOP_WEB_RUNTIME_SOCKET_MAX_BYTES } from './consts';
import { consts_DESKTOP_WEB_RUNTIME_SOCKET_DIRECTORY_PREFIX as DESKTOP_WEB_RUNTIME_SOCKET_DIRECTORY_PREFIX } from './consts';
import { consts_DESKTOP_WEB_RUNTIME_SOCKET_NAME as DESKTOP_WEB_RUNTIME_SOCKET_NAME } from './consts';
import { dirname, isAbsolute, basename, join } from 'node:path';




const utils_isDesktopWebRuntimeIpcEndpointPath = (value, platform = process.platform)=>{
    if (typeof value !== 'string' || value.includes('\0')) {
        return false;
    }
    if (platform === 'win32') {
        return value.startsWith(DESKTOP_WEB_RUNTIME_PIPE_PREFIX) && /^[a-f0-9-]{36}$/.test(value.slice(DESKTOP_WEB_RUNTIME_PIPE_PREFIX.length));
    }
    const directory = dirname(value);
    return isAbsolute(value) && Buffer.byteLength(value) <= DESKTOP_WEB_RUNTIME_SOCKET_MAX_BYTES && dirname(directory) === (/* inlined export .DESKTOP_WEB_RUNTIME_SOCKET_ROOT */"/tmp") && basename(directory).startsWith(DESKTOP_WEB_RUNTIME_SOCKET_DIRECTORY_PREFIX) && basename(directory).length === DESKTOP_WEB_RUNTIME_SOCKET_DIRECTORY_PREFIX.length + 6 && value === join(directory, DESKTOP_WEB_RUNTIME_SOCKET_NAME);
};

;

export { utils_isDesktopWebRuntimeIpcEndpointPath };
