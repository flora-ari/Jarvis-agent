import * as external_node_path_ from 'node:path';



const isWindowsForegroundBinding = (value)=>{
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    return 'allowSetForegroundWindow' in value && typeof value.allowSetForegroundWindow === 'function';
};
const resolveWindowsForegroundPath = ({ appPath, architecture = process.arch, isPackaged, resourcesPath })=>{
    if (architecture !== 'x64' && architecture !== 'arm64') {
        throw new Error(`Unsupported Windows foreground binding architecture: ${architecture}`);
    }
    if (isPackaged) {
        return (0,external_node_path_.join)(resourcesPath, 'tools', 'windows', 'today-windows-foreground.node');
    }
    return (0,external_node_path_.join)(appPath, 'dist', 'native', 'windows-foreground', `win-${architecture}`, 'today-windows-foreground.node');
};

;

export { isWindowsForegroundBinding, resolveWindowsForegroundPath };
