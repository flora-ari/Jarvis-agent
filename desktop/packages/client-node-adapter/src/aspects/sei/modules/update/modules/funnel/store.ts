import { base_UpdateCheckTrigger } from '../../../../../../../../platform-interface/contract/base';
import { WindowsReturnedObservationStore } from './windows-returned';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_path_ from 'node:path';







const UPDATE_ATTEMPT_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const UPDATE_BUILD = /^[1-9]\d{0,19}$/u;
const isUpdateAttemptId = (id)=>UPDATE_ATTEMPT_ID.test(id) && id !== '00000000-0000-0000-0000-000000000000';
const installationPathHash = (executable)=>{
    try {
        return (0,external_node_crypto_.createHash)('sha256').update((0,external_node_fs_namespaceObject.realpathSync)(executable)).digest('hex');
    } catch  {
        return undefined;
    }
};
const store_outcomes = new Set([
    'success',
    'failure',
    'cancelled',
    'excluded'
]);
const triggers = new Set(Object.values(base_UpdateCheckTrigger));
const store_identifier = /^[a-z0-9_:-]{1,64}$/iu;
const store_version = /^[0-9][0-9A-Za-z.+-]{0,79}$/u;
const store_isObject = (value)=>typeof value === 'object' && value !== null && !Array.isArray(value);
const isUpdateVersion = (value)=>store_isObject(value) && typeof value['build'] === 'string' && UPDATE_BUILD.test(value['build']) && typeof value['version'] === 'string' && store_version.test(value['version']);
const targetReadyFields = new Set([
    'upgrade_funnel_id',
    'timestamp_ms',
    'actual_version',
    'actual_build',
    'runtime_pid',
    'install_root_hash',
    'runtime_version_directory_id'
]);
const isWindowsTargetReady = (value, id, version, build, latest)=>store_isObject(value) && Object.keys(value).every((key)=>targetReadyFields.has(key)) && typeof id === 'string' && isUpdateAttemptId(id) && value['upgrade_funnel_id'] === id && value['actual_version'] === version && value['actual_build'] === build && isUpdateVersion({
        version,
        build
    }) && typeof value['timestamp_ms'] === 'number' && Number.isSafeInteger(value['timestamp_ms']) && value['timestamp_ms'] > 0 && value['timestamp_ms'] <= latest && typeof value['runtime_pid'] === 'number' && Number.isInteger(value['runtime_pid']) && value['runtime_pid'] > 0 && value['runtime_pid'] <= 0xffffffff && typeof value['install_root_hash'] === 'string' && /^[a-f0-9]{64}$/u.test(value['install_root_hash']) && (value['runtime_version_directory_id'] === undefined || typeof value['runtime_version_directory_id'] === 'string' && isUpdateAttemptId(value['runtime_version_directory_id']));
const isOutcome = (value, startedAt)=>store_isObject(value) && store_outcomes.has(value['result']) && typeof value['finishedAt'] === 'number' && Number.isSafeInteger(value['finishedAt']) && value['finishedAt'] >= startedAt && typeof value['phase'] === 'string' && store_identifier.test(value['phase']) && (value['reason'] === undefined || typeof value['reason'] === 'string' && store_identifier.test(value['reason'])) && (value['actualBuild'] === undefined || typeof value['actualBuild'] === 'string' && UPDATE_BUILD.test(value['actualBuild']));
const fileIdentity = /^\d{1,20}$/u;
const isShipItCursor = (value)=>store_isObject(value) && typeof value['device'] === 'string' && fileIdentity.test(value['device']) && typeof value['inode'] === 'string' && fileIdentity.test(value['inode']) && typeof value['offset'] === 'number' && Number.isSafeInteger(value['offset']) && value['offset'] >= 0;
const isMacShipItSnapshot = (value, startedAt)=>store_isObject(value) && typeof value['appliedAt'] === 'number' && Number.isSafeInteger(value['appliedAt']) && value['appliedAt'] >= startedAt && Array.isArray(value['cursors']) && value['cursors'].length <= 8 && value['cursors'].every(isShipItCursor) && typeof value['installationPathHash'] === 'string' && /^[a-f0-9]{64}$/u.test(value['installationPathHash']) && (value['lastObservedAt'] === undefined || typeof value['lastObservedAt'] === 'number' && Number.isSafeInteger(value['lastObservedAt']) && value['lastObservedAt'] >= value['appliedAt']);
const isReceipt = (value, id)=>store_isObject(value) && value['schema'] === 1 && value['id'] === id && typeof value['startedAt'] === 'number' && Number.isSafeInteger(value['startedAt']) && value['startedAt'] > 0 && isUpdateVersion(value['source']) && isUpdateVersion(value['target']) && (value['trigger'] === undefined || typeof value['trigger'] === 'string' && triggers.has(value['trigger'])) && (value['windowsApplyingProcess'] === undefined || typeof value['windowsApplyingProcess'] === 'string' && /^\d{1,10}:\d{1,16}$/u.test(value['windowsApplyingProcess'])) && (value['windowsInstallRootHash'] === undefined || typeof value['windowsInstallRootHash'] === 'string' && /^[0-9a-f]{64}$/u.test(value['windowsInstallRootHash'])) && (value['windowsAppliedAt'] === undefined || typeof value['windowsAppliedAt'] === 'number' && Number.isSafeInteger(value['windowsAppliedAt']) && value['windowsAppliedAt'] >= value['startedAt']) && typeof value['applying'] === 'boolean' && typeof value['startDelivered'] === 'boolean' && (value['outcome'] === undefined || isOutcome(value['outcome'], value['startedAt']));
const readBoundedUpdateFile = (path, limit)=>{
    try {
        const stat = (0,external_node_fs_namespaceObject.lstatSync)(path);
        if (!stat.isFile() || stat.size > limit) {
            return undefined;
        }
        const contents = (0,external_node_fs_namespaceObject.readFileSync)(path);
        return contents.length <= limit ? contents.toString('utf8') : undefined;
    } catch  {
        return undefined;
    }
};
/** Caller supplies a validated UUID. Preserve the last complete checkpoint if writing fails. */ const writeUpdateFile = (directory, id, data, fileName = `${id}.json`)=>{
    const temporary = (0,external_node_path_.join)(directory, `.${id}.${(0,external_node_crypto_.randomUUID)()}.tmp`);
    try {
        (0,external_node_fs_namespaceObject.mkdirSync)(directory, {
            recursive: true,
            mode: 448
        });
        const fd = (0,external_node_fs_namespaceObject.openSync)(temporary, 'wx', 384);
        try {
            (0,external_node_fs_namespaceObject.writeFileSync)(fd, JSON.stringify(data));
            (0,external_node_fs_namespaceObject.fsyncSync)(fd);
        } finally{
            (0,external_node_fs_namespaceObject.closeSync)(fd);
        }
        (0,external_node_fs_namespaceObject.renameSync)(temporary, (0,external_node_path_.join)(directory, fileName));
        return true;
    } catch  {
        try {
            (0,external_node_fs_namespaceObject.rmSync)(temporary, {
                force: true
            });
        } catch  {
        // A receipt failure is independent of the updater.
        }
        return false;
    }
};
class UpdateReceiptStore {
    constructor(directory){
        this.directory = directory;
        this.windowsReturned = new WindowsReturnedObservationStore((0,external_node_path_.join)(directory, 'windows-returned'));
    }
    read(id) {
        if (!isUpdateAttemptId(id)) {
            return undefined;
        }
        return this.readReceipt(this.path(id), id);
    }
    readLastWindowsApply() {
        return this.readReceipt((0,external_node_path_.join)(this.directory, 'last-windows-apply'));
    }
    readReceipt(path, expectedId) {
        const data = readBoundedUpdateFile(path, 4096);
        if (data === undefined) {
            return undefined;
        }
        try {
            const receipt = JSON.parse(data);
            if (!store_isObject(receipt)) {
                return undefined;
            }
            const { macShipIt, windowsTargetReady, ...base } = receipt;
            const id = base['id'];
            if (typeof id !== 'string' || !isUpdateAttemptId(id) || expectedId && expectedId !== id || !isReceipt(base, id)) {
                return undefined;
            }
            return {
                ...base,
                ...isMacShipItSnapshot(macShipIt, base.startedAt) ? {
                    macShipIt
                } : {},
                ...base.applying && isWindowsTargetReady(windowsTargetReady, id, base.target.version, base.target.build, Number.MAX_SAFE_INTEGER) && windowsTargetReady.timestamp_ms >= (base.windowsAppliedAt ?? base.startedAt) ? {
                    windowsTargetReady
                } : {}
            };
        } catch  {
            return undefined;
        }
    }
    list() {
        try {
            return (0,external_node_fs_namespaceObject.readdirSync)(this.directory).filter((name)=>name.endsWith('.json')).map((name)=>this.read(name.slice(0, -5))).filter((receipt)=>receipt !== undefined).sort((a, b)=>a.startedAt - b.startedAt);
        } catch  {
            return [];
        }
    }
    write(receipt) {
        return writeUpdateFile(this.directory, receipt.id, receipt);
    }
    rememberWindowsApply(receipt) {
        const previous = this.readLastWindowsApply();
        if (!previous || (previous.windowsAppliedAt ?? previous.startedAt) <= (receipt.windowsAppliedAt ?? receipt.startedAt)) {
            const prior = previous?.id === receipt.id ? previous.windowsTargetReady : undefined;
            const current = receipt.windowsTargetReady;
            const windowsTargetReady = prior && (!current || prior.timestamp_ms <= current.timestamp_ms) ? prior : current;
            writeUpdateFile(this.directory, receipt.id, {
                ...receipt,
                windowsTargetReady
            }, 'last-windows-apply');
        }
    }
    remove(id) {
        try {
            (0,external_node_fs_namespaceObject.rmSync)(this.path(id), {
                force: true
            });
        } catch  {
        // A delivered outcome may be replayed with the same attempt ID.
        }
    }
    path(id) {
        return (0,external_node_path_.join)(this.directory, `${id}.json`);
    }
}

;

export { UPDATE_ATTEMPT_ID, UPDATE_BUILD, isUpdateAttemptId, installationPathHash, store_outcomes, triggers, store_identifier, store_version, store_isObject, isUpdateVersion, targetReadyFields, isWindowsTargetReady, isOutcome, fileIdentity, isShipItCursor, isMacShipItSnapshot, isReceipt, readBoundedUpdateFile, writeUpdateFile, UpdateReceiptStore };
