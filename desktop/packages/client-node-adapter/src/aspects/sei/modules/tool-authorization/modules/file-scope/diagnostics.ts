import { base_ToolFileRoot } from '../../../../../../../../platform-interface/contract/base';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import * as external_node_os_namespaceObject from 'node:os';




const namedFolders = [
    base_ToolFileRoot.Desktop,
    base_ToolFileRoot.Documents,
    base_ToolFileRoot.Downloads
];
const cloudInvocationId = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/iu;
const drivePath = /^([a-z]:)[\\/]/iu;
const describePath = (path)=>{
    if (typeof path !== 'string') {
        return {
            kind: 'invalid'
        };
    }
    const volume = drivePath.exec(path)?.[1]?.toUpperCase();
    if (volume) {
        return {
            kind: 'drive',
            volume,
            volumeRoot: path.length === 3
        };
    }
    return {
        kind: /^[\\/]{2}/u.test(path) ? 'unc' : 'relative'
    };
};
const windowsFileScopeDiagnostic = (invocationId, capabilityId, root, path, denial, configuredFolder, effectiveRoot)=>{
    const location = describePath(path);
    const volumes = {};
    for (const folder of namedFolders){
        try {
            const configured = describePath(configuredFolder(folder));
            volumes[folder] = configured.volume ?? configured.kind;
        } catch  {
            volumes[folder] = 'unavailable';
        }
    }
    const error = denial.error;
    const errno = error?.code;
    const errnoNumber = error?.errno;
    const syscall = error?.syscall;
    return {
        id: effectiveRoot ? 'windows_file_authorization_rerouted' : 'windows_file_authorization_denied',
        layer: 'node',
        level: effectiveRoot ? base_LogLevel.Info : base_LogLevel.Warning,
        payload: {
            // The gateway assigns a random UUID. Never retain arbitrary IDs from request input.
            ...cloudInvocationId.test(invocationId) && {
                invocation_id: invocationId
            },
            capability_id: capabilityId,
            requested_root: root === base_ToolFileRoot.OtherFiles || namedFolders.some((folder)=>folder === root) ? root : 'unknown',
            ...effectiveRoot && {
                effective_root: effectiveRoot
            },
            reason: denial.reason,
            stage: denial.stage,
            ...denial.matchedRoot && {
                matched_root: denial.matchedRoot
            },
            ...denial.rerouteDenial && {
                reroute_denial: denial.rerouteDenial
            },
            ...typeof errno === 'string' && (Object.hasOwn(external_node_os_namespaceObject.constants.errno, errno) || errno === 'UNKNOWN') && {
                errno
            },
            ...typeof errnoNumber === 'number' && Number.isInteger(errnoNumber) && Math.abs(errnoNumber) <= 65535 && {
                errno_number: errnoNumber
            },
            ...(syscall === 'realpath' || syscall === 'lstat') && {
                syscall
            },
            target_path_kind: location.kind,
            ...location.volume && {
                target_volume: location.volume,
                target_is_volume_root: location.volumeRoot === true
            },
            // Keep the drive letter or path type, never directory names or UNC authorities.
            known_folder_volumes: volumes
        }
    };
};

;

export { namedFolders, cloudInvocationId, drivePath, describePath, windowsFileScopeDiagnostic };
