import { consts_TEMPORARY_LOG_MAX_AGE_MS } from '../storage-policy/consts';
import { FORMAL_LOG_MAX_BYTES } from '../storage-policy/consts';
import { TEMPORARY_LOG_MAX_BYTES } from '../storage-policy/consts';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_os_namespaceObject from 'node:os';






const stores = new Set();
const temporary_files_queues = new Set();
const temporary_files_active = new Map();
const temporary_files_uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const storeTemporaryName = new RegExp(`^([1-9][0-9]*)\\.(?:[0-9]+\\.[0-9]+|${temporary_files_uuid})\\.(upload\\.ndjson|retention\\.tmp)$`, 'u');
const workDirectoryName = /^today-client-logs-(?:query-)?(?:[1-9][0-9]*-)?[A-Za-z0-9]{6}$/u;
const archiveName = /^today-desktop-logs-[0-9]+(?:-[0-9]+)?\.zip$/u;
const queueDirectoryName = new RegExp(`^${temporary_files_uuid}(?:\\.tmp)?$`, 'u');
const queueArchiveName = new RegExp(`^archive\\.zip\\.${temporary_files_uuid}\\.tmp$`, 'u');
let nextCleanup = 0;
let failedKinds = new Set();
class TemporaryLogCapacityError extends Error {
}
/** Active paths are released only after their worker/streams have stopped. */ const protectTemporaryLogPath = (path)=>{
    const key = (0,external_node_path_.resolve)(path);
    temporary_files_active.set(key, (temporary_files_active.get(key) ?? 0) + 1);
    let released = false;
    return ()=>{
        if (released) return;
        released = true;
        const count = (temporary_files_active.get(key) ?? 1) - 1;
        if (count > 0) temporary_files_active.set(key, count);
        else temporary_files_active.delete(key);
    };
};
const protectedPath = (path)=>{
    const key = (0,external_node_path_.resolve)(path);
    return [
        ...temporary_files_active.keys()
    ].some((entry)=>key === entry || key.startsWith(entry + external_node_path_.sep));
};
const alive = (pid)=>{
    if (!pid || pid === process.pid) return false;
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        return !(error instanceof Error && 'code' in error && error.code === 'ESRCH');
    }
};
const temporary_files_children = (directory)=>{
    try {
        return (0,external_node_fs_namespaceObject.readdirSync)(directory);
    } catch  {
        return [];
    }
};
const ordinary = (path)=>{
    try {
        const info = (0,external_node_fs_namespaceObject.lstatSync)(path);
        return info.isSymbolicLink() || info.isFile() && info.nlink !== 1 ? undefined : info;
    } catch  {
        return undefined;
    }
};
const registerTemporaryLogStore = (filePath)=>{
    stores.add((0,external_node_path_.resolve)(filePath));
};
const registerTemporaryLogQueue = (directory)=>{
    temporary_files_queues.add((0,external_node_path_.resolve)(directory));
};
/** Only known log names are eligible; formal logs, dumps and unrelated files are never selected. */ const temporary_files_candidates = ()=>{
    const result = [];
    for (const file of stores){
        const prefix = (0,external_node_path_.basename)(file) + '.';
        for (const name of temporary_files_children((0,external_node_path_.dirname)(file))){
            if (!name.startsWith(prefix)) continue;
            const match = storeTemporaryName.exec(name.slice(prefix.length));
            if (!match) continue;
            const path = (0,external_node_path_.join)((0,external_node_path_.dirname)(file), name);
            const info = ordinary(path);
            if (!info?.isFile()) continue;
            const owner = Number(match[1]);
            result.push({
                path,
                bytes: {
                    [name.endsWith('.retention.tmp') ? 'rotation' : 'text']: info.size
                },
                modified: info.mtimeMs,
                owner
            });
        }
    }
    for (const name of temporary_files_children((0,external_node_os_namespaceObject.tmpdir)())){
        if (!workDirectoryName.test(name)) continue;
        const path = (0,external_node_path_.join)((0,external_node_os_namespaceObject.tmpdir)(), name);
        const directory = ordinary(path);
        if (!directory?.isDirectory()) continue;
        const owner = Number(/^today-client-logs-(?:query-)?([0-9]+)-/u.exec(name)?.[1]) || undefined;
        const bytes = {
            text: 0,
            archive: 0
        };
        let modified = directory.mtimeMs;
        let owned = true;
        for (const entry of temporary_files_children(path)){
            const info = ordinary((0,external_node_path_.join)(path, entry));
            if (!info?.isFile() || !/^source-[0-9]+\.ndjson$/u.test(entry) && !archiveName.test(entry)) {
                owned = false;
                break;
            }
            bytes[entry.endsWith('.zip') ? 'archive' : 'text'] += info.size;
            modified = Math.max(modified, info.mtimeMs);
        }
        if (owned) result.push({
            path,
            bytes,
            modified,
            owner
        });
    }
    for (const directory of temporary_files_queues){
        if (!ordinary(directory)?.isDirectory()) continue;
        for (const name of temporary_files_children(directory)){
            if (!queueDirectoryName.test(name)) continue;
            const path = (0,external_node_path_.join)(directory, name);
            const info = ordinary(path);
            if (!info?.isDirectory()) continue;
            let native = false;
            let createdAt;
            try {
                const metadataPath = (0,external_node_path_.join)(path, 'record.json');
                if (temporary_files_children(path).includes('record.json')) {
                    const metadata = ordinary(metadataPath);
                    if (!metadata?.isFile() || metadata.size > 8192) continue;
                    const record = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)(metadataPath, 'utf8'));
                    if (record?.version !== 1 || record.id !== name.replace(/\.tmp$/u, '') || !Number.isSafeInteger(record.createdAt) || record.createdAt <= 0) continue;
                    native = record.artifactKind !== undefined;
                    createdAt = record.createdAt;
                } else {
                    native = temporary_files_children(path).some((entry)=>entry.endsWith('.dmp') || entry === 'source.txt');
                }
            } catch  {
                continue;
            }
            if (native) continue;
            const bytes = {
                text: 0,
                archive: 0
            };
            let modified = info.mtimeMs;
            let owned = true;
            for (const entry of temporary_files_children(path)){
                const file = ordinary((0,external_node_path_.join)(path, entry));
                if (!file?.isFile()) {
                    owned = false;
                    break;
                }
                if (entry === 'source.ndjson') bytes.text += file.size;
                else if (entry === 'archive.zip' || queueArchiveName.test(entry)) bytes.archive += file.size;
                else if (entry !== 'record.json' && entry !== 'record.json.tmp') {
                    owned = false;
                    break;
                }
                modified = Math.max(modified, file.mtimeMs);
            }
            if (owned) result.push({
                path,
                bytes,
                modified: Math.min(modified, createdAt ?? modified),
                owner: process.pid
            });
        }
    }
    return [
        ...new Map(result.map((entry)=>[
                entry.path,
                entry
            ])).values()
    ];
};
/** Expired/inactive leftovers are bounded separately from live atomic source/ZIP conversions. */ const cleanupTemporaryLogs = (force = false, reservation)=>{
    if (!force && Date.now() < nextCleanup) return {};
    nextCleanup = Date.now() + (/* inlined export .LOG_RETENTION_RETRY_DELAY_MS */30000);
    failedKinds = new Set();
    const all = temporary_files_candidates().filter((entry)=>!protectedPath(entry.path) && (!alive(entry.owner) || entry.modified <= Date.now() - consts_TEMPORARY_LOG_MAX_AGE_MS));
    const totals = {
        text: 0,
        archive: 0,
        rotation: 0
    };
    const limit = (kind)=>(kind === 'rotation' ? FORMAL_LOG_MAX_BYTES : TEMPORARY_LOG_MAX_BYTES) - (reservation?.kind === kind ? reservation.bytes : 0);
    for (const entry of all)for (const kind of [
        'text',
        'archive',
        'rotation'
    ])totals[kind] += entry.bytes[kind] ?? 0;
    for (const entry of all.sort((left, right)=>left.modified - right.modified)){
        const expired = entry.modified <= Date.now() - consts_TEMPORARY_LOG_MAX_AGE_MS;
        const overBudget = [
            'text',
            'archive',
            'rotation'
        ].some((kind)=>(entry.bytes[kind] ?? 0) > 0 && totals[kind] > limit(kind));
        // Older versions did not put their PID in work-directory names. Do not evict a fresh unknown writer.
        if (!expired && !overBudget || !expired && entry.owner === undefined) continue;
        try {
            (0,external_node_fs_namespaceObject.rmSync)(entry.path, {
                force: true,
                recursive: true,
                maxRetries: 3,
                retryDelay: 50
            });
            for (const kind of [
                'text',
                'archive',
                'rotation'
            ])totals[kind] -= entry.bytes[kind] ?? 0;
        } catch  {
            for (const kind of [
                'text',
                'archive',
                'rotation'
            ])if ((entry.bytes[kind] ?? 0) > 0) failedKinds.add(kind);
        // Keep the visible leftover charged and retry later, without recursively logging.
        }
    }
    return totals;
};
/** Optional diagnostics cannot keep allocating after an older owned cleanup failed. */ const assertTemporaryLogCapacity = (kind, incomingBytes = 0)=>{
    const maximum = kind === 'rotation' ? FORMAL_LOG_MAX_BYTES : TEMPORARY_LOG_MAX_BYTES;
    if (!Number.isSafeInteger(incomingBytes) || incomingBytes < 0 || incomingBytes > maximum) {
        throw new TemporaryLogCapacityError('The temporary log exceeds its storage budget.');
    }
    const totals = cleanupTemporaryLogs(true, {
        kind,
        bytes: incomingBytes
    });
    const limit = maximum - incomingBytes;
    if (failedKinds.has(kind) || (totals[kind] ?? 0) > limit) {
        throw new TemporaryLogCapacityError('Existing temporary log storage could not be reclaimed.');
    }
};

;

export { stores, temporary_files_queues, temporary_files_active, temporary_files_uuid, storeTemporaryName, workDirectoryName, archiveName, queueDirectoryName, queueArchiveName, nextCleanup, failedKinds, TemporaryLogCapacityError, protectTemporaryLogPath, protectedPath, alive, temporary_files_children, ordinary, registerTemporaryLogStore, registerTemporaryLogQueue, temporary_files_candidates, cleanupTemporaryLogs, assertTemporaryLogCapacity };
