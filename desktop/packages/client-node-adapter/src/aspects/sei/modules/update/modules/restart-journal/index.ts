import { isUpdateAttemptId } from '../funnel/store';
import { isUpdateVersion } from '../funnel/store';
import { isShipItCursor } from '../funnel/store';
import { installationPathHash } from '../funnel/store';
import { writeUpdateFile } from '../funnel/store';
import { snapshotMacShipItLogs } from '../funnel/macos';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';







const restart_journal_RETENTION_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_RESTARTS = 8;
const RESTART_OBSERVATION_MS = 72 * 60 * 60 * 1000;
const RESTART_STILL_RUNNING_MS = 30000;
const launchId = (0,external_node_crypto_.randomUUID)();
const checkpoints = [
    'waiting_for_native_at',
    'native_staged_at',
    'install_prepared_at',
    'native_handoff_at',
    'before_quit_at',
    'will_quit_at',
    'quit_at',
    'still_running_at',
    'failure_at'
];
const sameFilesystemPath = (a, b)=>process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
const directoryFor = (userData, channel, create = false)=>{
    try {
        if (!(0,external_node_path_.isAbsolute)(userData) || ![
            'canary',
            'beta',
            'release',
            'default'
        ].includes(channel) || !(0,external_node_fs_namespaceObject.lstatSync)(userData).isDirectory()) {
            return undefined;
        }
        let path = (0,external_node_fs_namespaceObject.realpathSync)(userData);
        for (const segment of [
            'update-restart-diagnostics',
            channel
        ]){
            path = (0,external_node_path_.join)(path, segment);
            if (create) {
                (0,external_node_fs_namespaceObject.mkdirSync)(path, {
                    recursive: true,
                    mode: 448
                });
            }
            const stat = (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (!stat.isDirectory() || stat.isSymbolicLink() || !sameFilesystemPath((0,external_node_fs_namespaceObject.realpathSync)(path), path)) {
                return undefined;
            }
        }
        return path;
    } catch  {
        return undefined;
    }
};
const readRestartFile = (directory, id)=>{
    const path = (0,external_node_path_.join)(directory, `${id}.json`);
    const parent = (0,external_node_fs_namespaceObject.lstatSync)(directory, {
        bigint: true
    });
    if ((0,external_node_fs_namespaceObject.lstatSync)(path).isSymbolicLink()) {
        return undefined;
    }
    const openFlags = external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0) | (external_node_fs_namespaceObject.constants.O_NONBLOCK ?? 0);
    const fd = (0,external_node_fs_namespaceObject.openSync)(path, openFlags);
    try {
        const file = (0,external_node_fs_namespaceObject.fstatSync)(fd, {
            bigint: true
        });
        if (!file.isFile() || file.nlink !== 1n || file.size > 4096n) {
            return undefined;
        }
        const bytes = Buffer.alloc(Number(file.size));
        if ((0,external_node_fs_namespaceObject.readSync)(fd, bytes, 0, bytes.length, 0) !== bytes.length) {
            return undefined;
        }
        const current = (0,external_node_fs_namespaceObject.lstatSync)(path, {
            bigint: true
        });
        const currentParent = (0,external_node_fs_namespaceObject.lstatSync)(directory, {
            bigint: true
        });
        if (current.dev !== file.dev || current.ino !== file.ino || current.nlink !== 1n || current.ctimeNs !== file.ctimeNs || currentParent.dev !== parent.dev || currentParent.ino !== parent.ino || !sameFilesystemPath((0,external_node_fs_namespaceObject.realpathSync)(directory), directory)) {
            return undefined;
        }
        return bytes.toString('utf8');
    } finally{
        (0,external_node_fs_namespaceObject.closeSync)(fd);
    }
};
const restart_journal_isObject = (value)=>value !== null && typeof value === 'object' && !Array.isArray(value);
const restart_journal_timestamp = (value, minimum, maximum)=>typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
const readRecord = (directory, id, now)=>{
    try {
        const raw = readRestartFile(directory, id);
        if (!raw) {
            return undefined;
        }
        const record = JSON.parse(raw);
        if (!restart_journal_isObject(record) || record.schema !== 1 || typeof record.sourceLaunchId !== 'string' || !isUpdateAttemptId(record.sourceLaunchId) || !restart_journal_isObject(record.evidence)) {
            return undefined;
        }
        const data = record.evidence;
        const source = {
            version: data.source_version,
            build: data.source_build
        };
        const target = {
            version: data.target_version,
            build: data.target_build
        };
        if (data.restart_id !== id || !isUpdateVersion(source) || !isUpdateVersion(target) || !restart_journal_timestamp(data.requested_at, 1, now)) {
            return undefined;
        }
        const evidence = {
            restart_id: id,
            requested_at: data.requested_at,
            source_version: source.version,
            source_build: source.build,
            target_version: target.version,
            target_build: target.build,
            ...typeof data.upgrade_funnel_id === 'string' && isUpdateAttemptId(data.upgrade_funnel_id) ? {
                upgrade_funnel_id: data.upgrade_funnel_id
            } : {},
            ...typeof data.attempt_id === 'string' && isUpdateAttemptId(data.attempt_id) ? {
                attempt_id: data.attempt_id
            } : {},
            ...data.failure === 'provider_error' || data.failure === 'handoff_threw' ? {
                failure: data.failure
            } : {}
        };
        for (const key of checkpoints){
            const value = data[key];
            if (restart_journal_timestamp(value, data.requested_at, now)) {
                evidence[key] = value;
            }
        }
        const cursors = data.shipItCursors;
        const actual = {
            version: data.actual_version,
            build: data.actual_build
        };
        return {
            schema: 1,
            sourceLaunchId: record.sourceLaunchId,
            ...typeof record.sourcePathHash === 'string' && /^[a-f0-9]{64}$/u.test(record.sourcePathHash) ? {
                sourcePathHash: record.sourcePathHash
            } : {},
            evidence: {
                ...evidence,
                ...Array.isArray(cursors) && cursors.length <= 8 && cursors.every(isShipItCursor) ? {
                    shipItCursors: cursors.map(({ device, inode, offset })=>({
                            device,
                            inode,
                            offset
                        }))
                } : {},
                ...restart_journal_timestamp(data.next_launch_at, data.requested_at, now) && isUpdateVersion(actual) ? {
                    next_launch_at: data.next_launch_at,
                    actual_version: actual.version,
                    actual_build: actual.build,
                    ...typeof data.install_path_matches === 'boolean' ? {
                        install_path_matches: data.install_path_matches
                    } : {}
                } : {}
            }
        };
    } catch  {
        return undefined;
    }
};
const restart_journal_records = (directory, now)=>{
    const handle = (0,external_node_fs_namespaceObject.opendirSync)(directory);
    try {
        const result = [];
        // A normal directory contains at most eight receipts. Bound a restored or
        // corrupt directory independently of its reported size.
        for(let count = 0; count < 64; count += 1){
            const entry = handle.readSync();
            if (!entry) {
                return result.sort((a, b)=>a.evidence.requested_at - b.evidence.requested_at);
            }
            const id = entry.name.slice(0, -5);
            if (!entry.isFile() || !entry.name.endsWith('.json') || !isUpdateAttemptId(id)) {
                continue;
            }
            const row = readRecord(directory, id, now);
            if (row) {
                result.push(row);
            }
        }
        throw new Error('Too many restart diagnostics in this profile.');
    } finally{
        handle.closeSync();
    }
};
const readRestartEvidence = (userData, channel, now = Date.now())=>{
    try {
        const directory = directoryFor(userData, channel);
        if (!directory) {
            return [];
        }
        return restart_journal_records(directory, now).map((row)=>row.evidence).filter((row)=>now - row.requested_at <= restart_journal_RETENTION_MS).slice(-MAX_RESTARTS);
    } catch  {
        return [];
    }
};
class UpdateRestartJournal {
    constructor(application, executable, channel, sessionId = launchId){
        this.application = application;
        this.executable = executable;
        this.channel = channel;
        this.sessionId = sessionId;
        this.beforeQuit = ()=>this.mark('before_quit_at');
        this.willQuit = ()=>this.mark('will_quit_at');
        this.quit = ()=>this.mark('quit_at');
    }
    /** Called at adapter startup, before any web surface needs to report app-ready.
   * Returns full source/target detail if this launch returned to the unchanged source version. */ reconcileDetailed(actual) {
        try {
            const now = Date.now();
            const directory = directoryFor(this.application.getPath('userData'), this.channel);
            if (!directory || !isUpdateVersion(actual)) {
                return undefined;
            }
            const retained = this.prune(directory, now, MAX_RESTARTS);
            const previous = retained.at(-1);
            if (!previous || previous.sourceLaunchId === this.sessionId || previous.evidence.next_launch_at) {
                return undefined;
            }
            const pathHash = installationPathHash(this.executable);
            writeUpdateFile(directory, previous.evidence.restart_id, {
                ...previous,
                evidence: {
                    ...previous.evidence,
                    next_launch_at: now,
                    actual_version: actual.version,
                    actual_build: actual.build,
                    ...pathHash && previous.sourcePathHash ? {
                        install_path_matches: pathHash === previous.sourcePathHash
                    } : {}
                }
            });
            if (actual.build === previous.evidence.source_build && actual.version === previous.evidence.source_version && BigInt(previous.evidence.target_build) > BigInt(previous.evidence.source_build)) {
                return {
                    restartId: previous.evidence.restart_id,
                    ...previous.evidence.upgrade_funnel_id ? {
                        upgradeFunnelId: previous.evidence.upgrade_funnel_id
                    } : {},
                    source: {
                        version: previous.evidence.source_version,
                        build: previous.evidence.source_build
                    },
                    target: {
                        version: previous.evidence.target_version,
                        build: previous.evidence.target_build
                    },
                    observedAt: now
                };
            }
            return undefined;
        } catch  {
            // Diagnostics must not affect launch.
            return undefined;
        }
    }
    /** Called at adapter startup, before any web surface needs to report app-ready.
   * Returns the target build if this launch returned to the source build after an update restart. */ reconcile(actual) {
        return this.reconcileDetailed(actual)?.target.build;
    }
    /** Record a restart attempt if one is not already active for the current handoff (e.g. autoInstallOnAppQuit). */ beginIfNeeded(attempt, source, target, funnelId) {
        if (this.current) {
            return;
        }
        this.begin((0,external_node_crypto_.randomUUID)(), attempt, source, target, funnelId);
    }
    begin(id, attempt, source, target, funnelId) {
        try {
            const directory = directoryFor(this.application.getPath('userData'), this.channel, true);
            if (!directory || !isUpdateAttemptId(id) || !isUpdateVersion(source) || !isUpdateVersion(target)) {
                return;
            }
            this.detach();
            const now = Date.now();
            this.prune(directory, now, MAX_RESTARTS - 1);
            const current = {
                schema: 1,
                sourceLaunchId: this.sessionId,
                sourcePathHash: installationPathHash(this.executable),
                evidence: {
                    restart_id: id,
                    requested_at: now,
                    source_version: source.version,
                    source_build: source.build,
                    target_version: target.version,
                    target_build: target.build,
                    ...attempt && isUpdateAttemptId(attempt) ? {
                        attempt_id: attempt
                    } : {},
                    ...funnelId && isUpdateAttemptId(funnelId) ? {
                        upgrade_funnel_id: funnelId
                    } : {},
                    ...process.platform === 'darwin' ? {
                        shipItCursors: snapshotMacShipItLogs(this.executable, this.application.getPath('home'))
                    } : {}
                }
            };
            if (!writeUpdateFile(directory, id, current)) {
                return;
            }
            this.current = current;
            this.application.on('before-quit', this.beforeQuit);
            this.application.on('will-quit', this.willQuit);
            this.application.on('quit', this.quit);
            this.stillRunningTimer = setTimeout(()=>this.mark('still_running_at'), RESTART_STILL_RUNNING_MS);
            this.stillRunningTimer.unref();
        } catch  {
        // A failed diagnostic must never prevent the native update handoff.
        }
    }
    mark(key, failure, restartId) {
        try {
            const current = this.current;
            if (!current || current.evidence[key] !== undefined || restartId !== undefined && current.evidence.restart_id !== restartId) {
                return;
            }
            const directory = directoryFor(this.application.getPath('userData'), this.channel);
            if (!directory) {
                return;
            }
            this.current = {
                ...current,
                evidence: {
                    ...current.evidence,
                    [key]: Date.now(),
                    ...failure ? {
                        failure
                    } : {}
                }
            };
            writeUpdateFile(directory, current.evidence.restart_id, this.current);
        } catch  {
        // Recording an observation never changes updater behavior.
        }
    }
    detach() {
        if (!this.current) {
            return;
        }
        this.current = undefined;
        clearTimeout(this.stillRunningTimer);
        this.application.off('before-quit', this.beforeQuit);
        this.application.off('will-quit', this.willQuit);
        this.application.off('quit', this.quit);
    }
    prune(directory, now, keep) {
        const all = restart_journal_records(directory, now);
        const cutoff = Math.max(0, all.length - keep);
        return all.filter((row, index)=>{
            if (index >= cutoff && now - row.evidence.requested_at <= restart_journal_RETENTION_MS) {
                return true;
            }
            (0,external_node_fs_namespaceObject.rmSync)((0,external_node_path_.join)(directory, `${row.evidence.restart_id}.json`), {
                force: true
            });
            return false;
        });
    }
}


;

export { restart_journal_RETENTION_MS, MAX_RESTARTS, RESTART_OBSERVATION_MS, RESTART_STILL_RUNNING_MS, launchId, checkpoints, sameFilesystemPath, directoryFor, readRestartFile, restart_journal_isObject, restart_journal_timestamp, readRecord, restart_journal_records, readRestartEvidence, UpdateRestartJournal };
