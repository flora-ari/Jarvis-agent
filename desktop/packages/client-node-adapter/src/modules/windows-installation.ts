import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';




const ATTEMPT_DIRECTORY = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const FAILURE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const resolveWindowsInstallationRoot = (executable)=>{
    const directory = external_node_path_.win32.dirname(executable);
    const parent = external_node_path_.win32.dirname(directory);
    return external_node_path_.win32.basename(parent).toLowerCase() === 'versions' && ATTEMPT_DIRECTORY.test(external_node_path_.win32.basename(directory)) ? external_node_path_.win32.dirname(parent) : directory;
};
const hasRecentWindowsInstallFailure = (build, executable = process.execPath, platform = process.platform, localAppData = process.env.LOCALAPPDATA, now = Date.now())=>{
    if (platform !== 'win32' || !/^\d{1,20}$/u.test(build)) return false;
    const product = external_node_path_.win32.basename(executable).replace(/(?:\.runtime)?\.exe$/iu, '');
    const candidates = [
        external_node_path_.win32.join(resolveWindowsInstallationRoot(executable), '.today-update-failures', build)
    ];
    if (localAppData && external_node_path_.win32.isAbsolute(localAppData)) {
        candidates.push(external_node_path_.win32.join(localAppData, 'Today', 'UpdateRecovery', product, build));
    }
    return candidates.some((path)=>{
        try {
            const stat = (0,external_node_fs_namespaceObject.lstatSync)(path, {
                throwIfNoEntry: false
            });
            return Boolean(stat?.isFile() && now >= stat.mtimeMs && now - stat.mtimeMs < FAILURE_COOLDOWN_MS);
        } catch  {
            return false;
        }
    });
};

;

export { ATTEMPT_DIRECTORY, FAILURE_COOLDOWN_MS, resolveWindowsInstallationRoot, hasRecentWindowsInstallFailure };
