import { isUpdateAttemptId } from './store';
import { resolveWindowsInstallationRoot } from '../../../../../../modules/windows-installation';
import { readBoundedUpdateFile } from './store';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_perf_hooks_ from 'node:perf_hooks';







const consumeWindowsUpgradeLaunchId = ()=>{
    const id = process.env.TODAY_UPGRADE_LAUNCH_ID;
    delete process.env.TODAY_UPGRADE_LAUNCH_ID;
    return id && isUpdateAttemptId(id) ? id : undefined;
};
const windowsInstallRootHash = (executable)=>{
    const installationRoot = resolveWindowsInstallationRoot(external_node_path_.win32.normalize(executable)).toLowerCase();
    return (0,external_node_crypto_.createHash)('sha256').update(installationRoot).digest('hex');
};
// PID reuse alone must not hide a real later launch.
const windowsProcessIdentity = ()=>process.pid + ':' + Math.trunc(external_node_perf_hooks_.performance.timeOrigin);
const windowsRuntimeIdentity = (executable)=>{
    const install_root_hash = windowsInstallRootHash(executable);
    const directory = external_node_path_.win32.dirname(executable);
    const id = external_node_path_.win32.basename(directory).toLowerCase();
    if (external_node_path_.win32.basename(external_node_path_.win32.dirname(directory)).toLowerCase() === 'versions' && isUpdateAttemptId(id)) {
        return {
            install_root_hash,
            runtime_image_role: 'versioned',
            runtime_version_directory_id: id
        };
    }
    return {
        install_root_hash,
        runtime_image_role: executable.toLowerCase().endsWith('.runtime.exe') ? 'root_runtime' : 'unversioned'
    };
};
const readPointer = (root, file, read)=>{
    const contents = read(external_node_path_.win32.join(root, file), 37);
    if (contents?.length !== 37 || !contents.endsWith('\n')) {
        return undefined;
    }
    const id = contents.slice(0, -1);
    return isUpdateAttemptId(id) ? id : undefined;
};
const readJournal = (root, nativeId, receipt, read)=>{
    const text = read(external_node_path_.win32.join(root, '.today-update-attempts', `${nativeId}.ini`), 64 * 1024);
    if (text === undefined) {
        return undefined;
    }
    const fields = Object.create(null);
    let inUpdate = false;
    for (const line of text.split(/\r?\n/u)){
        const trimmed = line.trim();
        if (trimmed.startsWith('[')) {
            inUpdate = trimmed.toLowerCase() === '[update]';
        } else if (inUpdate) {
            const equals = trimmed.indexOf('=');
            if (equals > 0) {
                fields[trimmed.slice(0, equals).trim().toLowerCase()] = trimmed.slice(equals + 1).trim();
            }
        }
    }
    if (fields['id'] !== nativeId || fields['upgrade_funnel_id'] !== receipt.id || fields['build'] !== receipt.target.build || fields['version'] !== receipt.target.version) {
        return undefined;
    }
    return fields;
};
const readWindowsUpdateState = (receipt, publicExecutable, runtimeExecutable = process.execPath, read = readBoundedUpdateFile, localAppData = process.env.LOCALAPPDATA)=>{
    const runtimeDirectory = external_node_path_.win32.dirname(runtimeExecutable);
    const versionsDirectory = external_node_path_.win32.dirname(runtimeDirectory);
    const nativeId = external_node_path_.win32.basename(runtimeDirectory);
    const isVersioned = external_node_path_.win32.basename(versionsDirectory).toLowerCase() === 'versions' && isUpdateAttemptId(nativeId);
    const root = isVersioned ? external_node_path_.win32.dirname(versionsDirectory) : external_node_path_.win32.dirname(publicExecutable);
    const running = isVersioned ? readJournal(root, nativeId, receipt, read) : undefined;
    // Read the pointer after the journal. The installer publishes it before marking the journal done.
    const active = readPointer(root, '.today-active', read);
    if (running && active === nativeId) {
        return 'committed';
    }
    if (running && running['result'] === 'pending') {
        return 'waiting-for-commit';
    }
    const latest = readPointer(root, '.today-latest', read);
    if (latest && latest !== active) {
        const attempted = readJournal(root, latest, receipt, read);
        if (attempted?.['result'] === 'failure') {
            return 'failure';
        }
        if (attempted?.['result'] === 'pending' && localAppData && external_node_path_.win32.isAbsolute(localAppData)) {
            // The stable launcher creates this receipt when it adjudicates an interrupted transaction.
            const recovered = external_node_path_.win32.join(localAppData, 'Today', 'UpdateRecovery', `${latest}.recovered`);
            if (read(recovered, 0) !== undefined) {
                return 'failure';
            }
        }
    }
    return undefined;
};

;

export { consumeWindowsUpgradeLaunchId, windowsInstallRootHash, windowsProcessIdentity, windowsRuntimeIdentity, readPointer, readJournal, readWindowsUpdateState };
