import { deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT } from '../../../../../consts/deep-link';



const quoteWindowsArgument = (value)=>{
    if (!value || value.includes('\0') || /[\r\n]/u.test(value)) {
        throw new Error('A protocol launch argument is invalid.');
    }
    return `"${value.replace(/(\\*)"/gu, '$1$1\\"').replace(/(\\+)$/u, '$1$1')}"`;
};
const createWindowsProtocolCommand = (executable, appPath, launch)=>{
    const arguments_ = [
        executable
    ];
    if (appPath) {
        arguments_.push(appPath);
    }
    if (launch.isDevelopment) {
        arguments_.push('--target=windows', '--development', deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT);
        if (launch.localProfileId) {
            arguments_.push(`--local-profile-id=${launch.localProfileId}`);
        }
        if (launch.localWebOrigin) {
            arguments_.push(`--local-web-origin=${launch.localWebOrigin}`);
        }
        if (launch.environmentOverride) {
            arguments_.push(`--environment=${launch.environmentOverride}`);
        }
    }
    return `${arguments_.map(quoteWindowsArgument).join(' ')} "%1"`;
};
const parseWindowsRegistryKey = (key)=>{
    if (key.startsWith('HKEY_CURRENT_USER\\')) {
        return {
            hive: 'HKCU',
            subkey: key.slice('HKEY_CURRENT_USER\\'.length)
        };
    }
    if (key.startsWith('HKCU\\')) {
        return {
            hive: 'HKCU',
            subkey: key.slice('HKCU\\'.length)
        };
    }
    if (key.startsWith('HKEY_CLASSES_ROOT\\')) {
        return {
            hive: 'HKCR',
            subkey: key.slice('HKEY_CLASSES_ROOT\\'.length)
        };
    }
    if (key.startsWith('HKCR\\')) {
        return {
            hive: 'HKCR',
            subkey: key.slice('HKCR\\'.length)
        };
    }
    throw new Error('Unsupported Windows registry hive.');
};
const validateRegistrySnapshot = (encoded, scheme)=>{
    const buffer = Buffer.from(encoded, 'base64');
    const content = buffer.toString('utf16le');
    const root = `HKEY_CURRENT_USER\\Software\\Classes\\${scheme}`.toLowerCase();
    const keys = [
        ...content.matchAll(/^\[([^\]\r\n]+)\]\r?$/gmu)
    ].map((match)=>match[1].toLowerCase());
    if (buffer.byteLength > 1024 * 1024 || !content.startsWith('\uFEFFWindows Registry Editor Version 5.00') || keys.length === 0 || keys.some((key)=>key !== root && !key.startsWith(`${root}\\`))) {
        throw new Error('The saved protocol registration is invalid.');
    }
    return buffer;
};
const registrySnapshotHasValue = (snapshot, scheme, subkey, valueName)=>{
    const expectedKey = `HKEY_CURRENT_USER\\Software\\Classes\\${scheme}${subkey}`.toLowerCase();
    let currentKey = '';
    for (const line of snapshot.toString('utf16le').split(/\r?\n/u)){
        const key = /^\[([^\]]+)\]$/u.exec(line);
        if (key) {
            currentKey = key[1].toLowerCase();
        } else if (currentKey === expectedKey && line.startsWith(`${valueName}=`)) {
            return true;
        }
    }
    return false;
};

;

export { quoteWindowsArgument, createWindowsProtocolCommand, parseWindowsRegistryKey, validateRegistrySnapshot, registrySnapshotHasValue };
