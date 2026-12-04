import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';




const public_executable_ATTEMPT_DIRECTORY = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const resolveWindowsPublicExecutable = (executable)=>{
    const directory = external_node_path_.win32.dirname(executable);
    const parent = external_node_path_.win32.dirname(directory);
    const root = external_node_path_.win32.basename(parent).toLowerCase() === 'versions' && public_executable_ATTEMPT_DIRECTORY.test(external_node_path_.win32.basename(directory)) ? external_node_path_.win32.dirname(parent) : directory;
    const name = external_node_path_.win32.basename(executable).replace(/\.runtime\.exe$/iu, '.exe');
    const launcher = external_node_path_.win32.join(root, name);
    try {
        return launcher !== executable && (0,external_node_fs_namespaceObject.existsSync)(launcher) ? launcher : executable;
    } catch  {
        return executable;
    }
};
const resolvePublicExecutable = (executable = process.execPath, platform = process.platform)=>{
    if (platform === 'win32') {
        return resolveWindowsPublicExecutable(executable);
    }
    const candidate = platform === 'linux' ? executable.replace(/\.electron$/u, '') : executable;
    try {
        return candidate !== executable && (0,external_node_fs_namespaceObject.existsSync)(candidate) ? candidate : executable;
    } catch  {
        return executable;
    }
};
const publicRelaunchOptions = ()=>{
    const executable = resolvePublicExecutable();
    return executable === process.execPath ? {} : {
        execPath: executable
    };
};

;

export { public_executable_ATTEMPT_DIRECTORY, resolveWindowsPublicExecutable, resolvePublicExecutable, publicRelaunchOptions };
