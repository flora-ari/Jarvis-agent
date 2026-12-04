import * as external_node_path_ from 'node:path';



const utils_sameFile = (before, after)=>before.dev === after.dev && before.ino === after.ino && before.size === after.size && before.mtimeMs === after.mtimeMs && before.ctimeMs === after.ctimeMs;
const getSpawnBinaryRole = (binaryPath)=>{
    const name = external_node_path_.win32.basename(binaryPath).toLowerCase();
    if (name === 'todaywindowsplatformhost.exe') {
        return 'platform_host';
    }
    if (name === 'todaywindowscrashmonitor.exe') {
        return 'crash_monitor';
    }
    return 'other';
};

;

export { utils_sameFile, getSpawnBinaryRole };
