import { isUpdateAttemptId } from '../funnel/store';
import { isUpdateVersion } from '../funnel/store';
import { writeUpdateFile } from '../funnel/store';
import { readBoundedUpdateFile } from '../funnel/store';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';





const windowsReturnedRestarts = (observations)=>observations.filter((observation)=>observation.actual_build_role === 'source').map((observation)=>({
            restart_id: observation.upgrade_funnel_id,
            upgrade_funnel_id: observation.upgrade_funnel_id,
            source_version: observation.source_version,
            source_build: observation.source_build,
            target_version: observation.target_version,
            target_build: observation.target_build,
            actual_version: observation.actual_version,
            actual_build: observation.actual_build,
            next_launch_at: observation.timestamp_ms,
            ...observation.source_install_root_hash ? {
                install_path_matches: observation.install_root_hash === observation.source_install_root_hash
            } : {},
            windowsRestart: observation
        }));
const RETURNED_UPDATE_EVENT = 'desktop_update_returned_to_source';
const RETRY_MS = 5 * 60000;
const MAX_AGE_MS = 14 * 24 * 60 * 60000;
class ReturnedUpdateReporter {
    constructor(directory, observations, upload, notify){
        this.directory = directory;
        this.observations = observations;
        this.upload = upload;
        this.notify = notify;
        this.stop = new AbortController();
    }
    async run() {
        if (this.stop.signal.aborted) return;
        if (this.flight) return await this.flight;
        this.flight = this.process();
        try {
            await this.flight;
        } catch  {
        // A profile can disappear during reset. A later launch may still have the attempt.
        } finally{
            this.flight = undefined;
        }
    }
    dispose() {
        clearTimeout(this.retry);
        this.stop.abort();
    }
    async process() {
        const now = Date.now();
        const eligible = this.observations().filter((entry)=>entry.next_launch_at !== undefined && Number.isSafeInteger(entry.next_launch_at) && entry.next_launch_at <= now && entry.next_launch_at >= now - MAX_AGE_MS && isUpdateAttemptId(entry.restart_id) && isUpdateVersion({
                version: entry.source_version,
                build: entry.source_build
            }) && isUpdateVersion({
                version: entry.target_version,
                build: entry.target_build
            }) && entry.actual_build === entry.source_build && entry.actual_version === entry.source_version && BigInt(entry.target_build) > BigInt(entry.source_build));
        this.prune(now);
        let retry = false;
        for (const entry of eligible){
            if (this.stop.signal.aborted) return;
            try {
                if (!await this.deliver(entry)) retry = true;
            } catch  {
                retry = true;
            }
        }
        clearTimeout(this.retry);
        if (retry && !this.stop.signal.aborted) {
            this.retry = setTimeout(()=>this.run(), RETRY_MS);
            this.retry.unref();
        }
    }
    async deliver(entry) {
        const id = entry.restart_id;
        const state = this.read(id);
        if (state.delivered) return true;
        if (!state.uploadId) {
            try {
                const signal = AbortSignal.any([
                    this.stop.signal,
                    AbortSignal.timeout(60000)
                ]);
                const uploadId = await this.upload(entry, signal);
                if (uploadId && isUpdateAttemptId(uploadId)) {
                    state.uploadId = uploadId;
                    if (!writeUpdateFile(this.directory, id, state)) return false;
                }
            } catch  {
            // Still report the observation when the Admin backend is unavailable.
            }
        }
        if (this.stop.signal.aborted) return false;
        if (state.uploadId || !state.pendingReported) {
            await this.notify(entry, state.uploadId);
            if (state.uploadId) state.delivered = true;
            else state.pendingReported = true;
            if (!writeUpdateFile(this.directory, id, state)) return false;
        }
        return state.delivered === true;
    }
    read(id) {
        const raw = readBoundedUpdateFile((0,external_node_path_.join)(this.directory, id + '.json'), 512);
        if (!raw) return {};
        try {
            const state = JSON.parse(raw);
            if (typeof state?.uploadId === 'string' && isUpdateAttemptId(state.uploadId)) {
                return {
                    uploadId: state.uploadId,
                    delivered: state.delivered === true ? true : undefined
                };
            }
            return state?.pendingReported === true ? {
                pendingReported: true
            } : {};
        } catch  {
            return {};
        }
    }
    prune(now) {
        try {
            for (const file of (0,external_node_fs_namespaceObject.readdirSync)(this.directory, {
                withFileTypes: true
            })){
                if (!file.isFile() || !file.name.endsWith('.json') || !isUpdateAttemptId(file.name.slice(0, -5))) continue;
                const path = (0,external_node_path_.join)(this.directory, file.name);
                if ((0,external_node_fs_namespaceObject.statSync)(path).mtimeMs < now - MAX_AGE_MS) (0,external_node_fs_namespaceObject.rmSync)(path, {
                    force: true
                });
            }
        } catch  {
        // Includes the first launch, before the first receipt directory exists.
        }
    }
}

;

export { windowsReturnedRestarts, RETURNED_UPDATE_EVENT, RETRY_MS, MAX_AGE_MS, ReturnedUpdateReporter };
