import { isUpdateAttemptId } from './store';
import { isUpdateVersion } from './store';
import { isWindowsTargetReady } from './store';
import { readBoundedUpdateFile } from './store';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';






const windows_returned_retentionMs = 14 * 24 * 60 * 60 * 1000;
const maximumRecords = 8;
const windows_returned_fields = new Set([
    'upgrade_funnel_id',
    'timestamp_ms',
    'source_version',
    'source_build',
    'target_version',
    'target_build',
    'actual_version',
    'actual_build',
    'actual_build_role',
    'correlation_source',
    'runtime_pid',
    'parent_pid',
    'runtime_image_role',
    'runtime_version_directory_id',
    'source_install_root_hash',
    'install_root_hash',
    'prior_target_ready'
]);
const isHash = (value)=>typeof value === 'string' && /^[a-f0-9]{64}$/u.test(value);
const isPid = (value)=>typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
const isReturnedObservation = (input, id)=>{
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return false;
    }
    const value = input;
    const role = value['runtime_image_role'];
    const slot = value['runtime_version_directory_id'];
    return Object.keys(value).every((key)=>windows_returned_fields.has(key)) && isUpdateAttemptId(id) && value['upgrade_funnel_id'] === id && value['actual_build_role'] === 'source' && (value['correlation_source'] === 'launcher' || value['correlation_source'] === 'applying_receipt') && isUpdateVersion({
        version: value['source_version'],
        build: value['source_build']
    }) && isUpdateVersion({
        version: value['target_version'],
        build: value['target_build']
    }) && (value['source_build'] !== value['target_build'] || value['source_version'] !== value['target_version']) && value['actual_build'] === value['source_build'] && value['actual_version'] === value['source_version'] && (role === 'versioned' ? typeof slot === 'string' && isUpdateAttemptId(slot) : (role === 'root_runtime' || role === 'unversioned') && slot === undefined) && isHash(value['install_root_hash']) && (value['source_install_root_hash'] === undefined || isHash(value['source_install_root_hash'])) && isPid(value['runtime_pid']) && isPid(value['parent_pid']) && typeof value['timestamp_ms'] === 'number' && Number.isSafeInteger(value['timestamp_ms']) && value['timestamp_ms'] > 0 && (value['prior_target_ready'] === undefined || isWindowsTargetReady(value['prior_target_ready'], id, value['target_version'], value['target_build'], value['timestamp_ms']));
};
const windows_returned_remove = (path)=>{
    try {
        (0,external_node_fs_namespaceObject.rmSync)(path, {
            force: true
        });
    } catch  {
    // Other processes may prune concurrently. A later read retries cleanup.
    }
};
class WindowsReturnedObservationStore {
    constructor(directory){
        this.directory = directory;
    }
    read(now = Date.now()) {
        const observations = [];
        try {
            for (const name of (0,external_node_fs_namespaceObject.readdirSync)(this.directory)){
                const id = name.slice(0, -5);
                if (!name.endsWith('.json') || !isUpdateAttemptId(id)) {
                    continue;
                }
                const path = (0,external_node_path_.join)(this.directory, name);
                const text = readBoundedUpdateFile(path, 4096);
                if (!text) {
                    continue;
                }
                try {
                    const observation = JSON.parse(text);
                    if (!isReturnedObservation(observation, id) || observation.timestamp_ms > now) {
                        continue;
                    }
                    if (now - observation.timestamp_ms <= windows_returned_retentionMs) {
                        observations.push(observation);
                    } else {
                        windows_returned_remove(path);
                    }
                } catch  {
                // An unreadable observation must not hide valid attempts.
                }
            }
        } catch  {
            return [];
        }
        observations.sort((a, b)=>b.timestamp_ms - a.timestamp_ms || a.upgrade_funnel_id.localeCompare(b.upgrade_funnel_id));
        for (const stale of observations.splice(maximumRecords)){
            windows_returned_remove((0,external_node_path_.join)(this.directory, stale.upgrade_funnel_id + '.json'));
        }
        return observations;
    }
    remember(observation) {
        const id = observation.upgrade_funnel_id;
        const now = Date.now();
        if (!isReturnedObservation(observation, id) || observation.timestamp_ms > now || now - observation.timestamp_ms > windows_returned_retentionMs) {
            return;
        }
        const temporary = (0,external_node_path_.join)(this.directory, '.' + (0,external_node_crypto_.randomUUID)() + '.tmp');
        try {
            (0,external_node_fs_namespaceObject.mkdirSync)(this.directory, {
                recursive: true,
                mode: 448
            });
            const fd = (0,external_node_fs_namespaceObject.openSync)(temporary, 'wx', 384);
            try {
                (0,external_node_fs_namespaceObject.writeFileSync)(fd, JSON.stringify(observation));
                (0,external_node_fs_namespaceObject.fsyncSync)(fd);
            } finally{
                (0,external_node_fs_namespaceObject.closeSync)(fd);
            }
            // Publish only a complete file. Concurrent launches cannot refresh the first observation.
            (0,external_node_fs_namespaceObject.linkSync)(temporary, (0,external_node_path_.join)(this.directory, id + '.json'));
        } catch  {
        // An existing record wins. Filesystem failures cannot interfere with readiness.
        } finally{
            windows_returned_remove(temporary);
        }
        this.read(now);
    }
}

;

export { windows_returned_retentionMs, maximumRecords, windows_returned_fields, isHash, isPid, isReturnedObservation, windows_returned_remove, WindowsReturnedObservationStore };
