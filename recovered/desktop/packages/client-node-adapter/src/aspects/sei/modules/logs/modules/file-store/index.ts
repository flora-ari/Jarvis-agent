import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { registerTemporaryLogStore } from '../temporary-files/index';
import { cleanupTemporaryLogs } from '../temporary-files/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { TEMPORARY_LOG_MAX_BYTES } from '../storage-policy/consts';
import { protectTemporaryLogPath } from '../temporary-files/index';
import { LOCAL_LOG_COLLECTION_BYTES } from '../collection-policy/index';
import { serializeDiagnosticEntries } from './utils';
import { NODE_TELEMETRY_FAILURE_ID } from '../telemetry-delivery/consts';
import { DEFAULT_FILE_LOG_RETENTION_CHECK_INTERVAL_MS } from './consts';
import { assertTemporaryLogCapacity } from '../temporary-files/index';
import { resolvePositiveInteger } from './utils';
import { DEFAULT_FILE_LOG_MAX_AGE_MS } from './consts';
import { FORMAL_LOG_MAX_BYTES } from '../storage-policy/consts';
import { DEFAULT_FILE_LOG_MAX_BYTES } from './consts';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { FileLogRetention } from './modules/retention/index';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_path_ from 'node:path';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, postConstruct, injectable } from 'inversify';


















class FileLogStore extends readonly_events_ReadonlyEvents {
    get droppedEntryCount() {
        return this.discardedEntries;
    }
    initialize() {
        try {
            if (this.config.filePath.length === 0) {
                throw new Error('The file log path must not be empty.');
            }
            (0,external_node_fs_namespaceObject.mkdirSync)((0,external_node_path_.dirname)(this.config.filePath), {
                recursive: true
            });
            registerTemporaryLogStore(this.config.filePath);
            cleanupTemporaryLogs(true);
            const descriptor = (0,external_node_fs_namespaceObject.openSync)(this.config.filePath, 'a', (/* inlined export .FILE_LOG_FILE_MODE */384));
            (0,external_node_fs_namespaceObject.closeSync)(descriptor);
            (0,external_node_fs_namespaceObject.chmodSync)(this.config.filePath, (/* inlined export .FILE_LOG_FILE_MODE */384));
            const retentionCheckLineCount = this.retentionCheckLineCount;
            this.linesSinceRetentionCheck = retentionCheckLineCount - 1;
            this.timer = setInterval(()=>{
                this.flush();
                cleanupTemporaryLogs();
            }, this.flushIntervalMs);
            this.timer.unref();
        } catch  {
            this.disable();
        }
    }
    async openDirectory() {
        if (this.failed || this.disposed) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The local log directory is unavailable.');
        }
        try {
            const error = await external_electron_.shell.openPath((0,external_node_path_.dirname)(this.config.filePath));
            if (error.length > 0) {
                throw new Error(error);
            }
        } catch  {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The local log directory could not be opened.');
        }
    }
    append(entry) {
        if (this.failed || this.disposed) {
            return false;
        }
        try {
            const serialized = JSON.stringify(entry);
            if (serialized === undefined) {
                throw new Error('The file log entry is not serializable.');
            }
            const line = `${serialized}\n`;
            const bytes = Buffer.byteLength(line);
            const pendingLimit = Math.min(this.maxBytes, TEMPORARY_LOG_MAX_BYTES);
            if (bytes > pendingLimit) {
                this.discardedEntries += 1;
                return true;
            }
            while(this.pendingBytes + bytes > pendingLimit){
                this.pendingBytes -= Buffer.byteLength(this.pendingLines.shift());
                this.discardedEntries += 1;
                this.pendingEvicted = true;
            }
            this.pendingLines.push(line);
            this.pendingBytes += bytes;
            this.emit('appended', Object.freeze({
                serialized
            }));
            return true;
        } catch  {
            this.disable();
            return false;
        }
    }
    flush() {
        this.flushPending(true);
    }
    /** Remote queries scan and filter their frozen snapshot in a dedicated worker. */ async flushForQuery() {
        await this.waitForRetention();
        this.flushPending(false);
        if (this.failed || this.disposed) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The local log store is unavailable.');
        }
    }
    flushPending(checkRetention, afterRetention = false, shuttingDown = false) {
        if (this.failed || this.disposed || this.pendingLines.length === 0 || !shuttingDown && this.retentionWorker.isCommitting) {
            return;
        }
        try {
            const maxBytes = this.maxBytes;
            let existingBytes = 0;
            try {
                existingBytes = (0,external_node_fs_namespaceObject.statSync)(this.config.filePath).size;
            } catch (error) {
                if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error;
            }
            const available = Math.max(0, maxBytes - existingBytes);
            const pressure = this.pendingBytes > available;
            // Make room before appending. Failed rotation never authorizes an oversized append.
            if (checkRetention && pressure && !afterRetention && this.retention === undefined && Date.now() >= this.retentionRetryAt) {
                this.scheduleRetention(Math.min(Math.floor(maxBytes * (/* inlined export .FILE_LOG_SIZE_RETENTION_TARGET_RATIO */0.9)), Math.max(0, maxBytes - this.pendingBytes)));
                return;
            }
            const lines = [];
            const remaining = [];
            let bytes = 0;
            let largestLine = 0;
            let blocked = false;
            for (const line of this.pendingLines){
                const length = Buffer.byteLength(line);
                if (!blocked && bytes + length <= available) {
                    lines.push(line);
                    bytes += length;
                    largestLine = Math.max(largestLine, length);
                } else {
                    blocked = true;
                    remaining.push(line);
                }
            }
            this.pendingLines.length = 0;
            for (const line of remaining)this.pendingLines.push(line);
            this.pendingBytes = remaining.reduce((total, line)=>total + Buffer.byteLength(line), 0);
            if (bytes > 0) {
                (0,external_node_fs_namespaceObject.appendFileSync)(this.config.filePath, lines.join(''), {
                    encoding: 'utf8',
                    mode: (/* inlined export .FILE_LOG_FILE_MODE */384)
                });
            }
            this.linesSinceRetentionCheck += lines.length;
            const reachedAgeCheckThreshold = this.linesSinceRetentionCheck >= this.retentionCheckLineCount && Date.now() >= this.nextRetentionCheckAt;
            const queueWasEvicted = this.pendingEvicted;
            this.pendingEvicted = false;
            if (checkRetention && (this.pendingBytes > 0 || queueWasEvicted || !afterRetention && (existingBytes + bytes >= maxBytes || reachedAgeCheckThreshold))) {
                const target = this.pendingBytes > 0 ? Math.min(Math.floor(maxBytes * (/* inlined export .FILE_LOG_SIZE_RETENTION_TARGET_RATIO */0.9)), Math.max(0, maxBytes - this.pendingBytes)) : queueWasEvicted || pressure || existingBytes + bytes >= maxBytes ? Math.max(largestLine, Math.floor(maxBytes * (/* inlined export .FILE_LOG_SIZE_RETENTION_TARGET_RATIO */0.9))) : maxBytes;
                this.scheduleRetention(target);
            }
        } catch  {
            this.disable();
        }
    }
    async createUploadSnapshot(startTime) {
        if (startTime !== undefined && (!Number.isFinite(startTime) || startTime < 0)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The log upload start time is invalid.');
        }
        if (this.failed || this.disposed || this.snapshotCleanupFailures.size > 0) {
            return {
                status: 'failed'
            };
        }
        this.flushPending(false);
        if (this.failed) {
            return {
                status: 'failed'
            };
        }
        let snapshotPath;
        try {
            await this.waitForRetention();
            if (this.failed || this.disposed) {
                return {
                    status: 'failed'
                };
            }
            this.scheduleRetention(this.maxBytes);
            await this.waitForRetention();
            if (this.failed || this.disposed) {
                return {
                    status: 'failed'
                };
            }
            snapshotPath = this.createTemporaryPath('upload.ndjson');
            const release = protectTemporaryLogPath(snapshotPath);
            this.snapshotReleases.set(snapshotPath, release);
            this.uploadSnapshotPaths.add(snapshotPath);
            const result = await this.retentionWorker.run({
                temporaryPath: snapshotPath,
                cutoffTime: Math.max(Date.now() - this.maxAgeMs, startTime ?? 0),
                maxBytes: Math.min(this.maxBytes, TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES),
                snapshot: true,
                signal: this.lifetimeAbort.signal
            });
            if (result.size === 0) {
                this.removeUploadSnapshot({
                    path: snapshotPath,
                    byteLength: 0
                });
                return {
                    status: 'empty'
                };
            }
            this.uploadSnapshotPaths.add(snapshotPath);
            return {
                status: 'ready',
                snapshot: {
                    path: snapshotPath,
                    byteLength: result.size
                }
            };
        } catch  {
            if (snapshotPath) this.removeUploadSnapshot({
                path: snapshotPath,
                byteLength: 0
            });
            return {
                status: 'failed'
            };
        }
    }
    createDiagnosticUploadSnapshot(entries) {
        if (this.failed || this.disposed || this.snapshotCleanupFailures.size > 0) {
            return {
                status: 'failed'
            };
        }
        const source = serializeDiagnosticEntries(entries);
        if (source === undefined) {
            return {
                status: 'failed'
            };
        }
        if (source.length === 0) {
            return {
                status: 'empty'
            };
        }
        try {
            // Never flush, scan or fall back to retained logs for an automatic startup upload.
            return this.writeUploadSnapshot(source);
        } catch  {
            return {
                status: 'failed'
            };
        }
    }
    createTelemetryDeliveryUploadSnapshot(entries) {
        if (this.failed || this.disposed || this.snapshotCleanupFailures.size > 0 || entries.length > (/* inlined export .NODE_TELEMETRY_ARCHIVE_LIMIT */20)) {
            return {
                status: 'failed'
            };
        }
        if (entries.length === 0) {
            return {
                status: 'empty'
            };
        }
        try {
            const lines = entries.map((entry)=>{
                if (entry.id !== NODE_TELEMETRY_FAILURE_ID || entry.layer !== 'node') {
                    throw new TypeError('Invalid telemetry delivery diagnostic entry.');
                }
                // Automatic upload is limited to the transport-owned projection.
                return JSON.stringify({
                    id: entry.id,
                    level: entry.level,
                    payload: entry.payload,
                    platform: entry.platform,
                    layer: entry.layer,
                    time: entry.time,
                    app_version: entry.app_version,
                    runtime_environment: entry.runtime_environment
                });
            });
            const source = `${lines.join('\n')}\n`;
            if (Buffer.byteLength(source) > (/* inlined export .NODE_TELEMETRY_ARCHIVE_MAX_BYTES */65536)) {
                return {
                    status: 'failed'
                };
            }
            return this.writeUploadSnapshot(source);
        } catch  {
            return {
                status: 'failed'
            };
        }
    }
    async createReadWindow(maxBytes) {
        if (this.failed || this.disposed || !Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
            return undefined;
        }
        await this.waitForRetention();
        if (this.failed || this.disposed) {
            return undefined;
        }
        this.flushPending(false);
        if (this.failed) {
            return undefined;
        }
        try {
            const size = (0,external_node_fs_namespaceObject.statSync)(this.config.filePath).size;
            return Object.freeze({
                endExclusive: size,
                path: this.config.filePath,
                start: Math.max(0, size - maxBytes)
            });
        } catch  {
            return undefined;
        }
    }
    removeUploadSnapshot(snapshot) {
        if (!this.uploadSnapshotPaths.has(snapshot.path)) {
            return;
        }
        if (!this.removeFileQuietly(snapshot.path)) {
            this.snapshotReleases.get(snapshot.path)?.();
            this.snapshotReleases.delete(snapshot.path);
            this.snapshotCleanupFailures.add(snapshot.path);
            return;
        }
        this.uploadSnapshotPaths.delete(snapshot.path);
        this.snapshotCleanupFailures.delete(snapshot.path);
        this.snapshotReleases.get(snapshot.path)?.();
        this.snapshotReleases.delete(snapshot.path);
        cleanupTemporaryLogs(true);
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        if (this.timer !== undefined) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
        this.retentionAbort?.abort();
        this.lifetimeAbort.abort();
        // Cancellation prevents publication; persist pending records even during the commit gate.
        this.flushPendingOnDispose();
        this.disposed = true;
    }
    async waitForRetention() {
        while(this.retention !== undefined){
            await this.retention;
        }
    }
    scheduleRetention(maxBytes) {
        if (this.retention !== undefined || this.failed || this.disposed || Date.now() < this.retentionRetryAt) {
            return;
        }
        const controller = new AbortController();
        this.retentionAbort = controller;
        this.markRetentionChecked();
        this.retention = this.performRetention(maxBytes, controller);
    }
    async performRetention(maxBytes, controller) {
        try {
            await this.retentionWorker.run({
                temporaryPath: this.createTemporaryPath('retention.tmp'),
                cutoffTime: Date.now() - this.maxAgeMs,
                maxBytes,
                signal: controller.signal
            });
        } catch  {
            this.retentionRetryAt = Date.now() + (/* inlined export .LOG_RETENTION_RETRY_DELAY_MS */30000);
        // The original file remains intact on cancellation, rotation, or worker failure.
        // Retention failure must not fuse the append-only logger or recursively report a log.
        } finally{
            if (this.retentionAbort === controller) {
                this.retentionAbort = undefined;
                this.retention = undefined;
                this.flushPending(true, true);
            }
        }
    }
    flushPendingOnDispose() {
        if (this.failed || this.pendingLines.length === 0) {
            return;
        }
        // Use the same byte budget during shutdown, including while a candidate is committing.
        this.flushPending(false, true, true);
        this.discardedEntries += this.pendingLines.length;
        this.pendingLines.length = 0;
        this.pendingBytes = 0;
    }
    disable() {
        this.failed = true;
        this.retentionAbort?.abort();
        this.lifetimeAbort.abort();
        this.pendingLines.length = 0;
        this.pendingBytes = 0;
        if (this.timer === undefined) {
            return;
        }
        clearInterval(this.timer);
        this.timer = undefined;
    }
    markRetentionChecked() {
        this.linesSinceRetentionCheck = 0;
        this.nextRetentionCheckAt = Date.now() + DEFAULT_FILE_LOG_RETENTION_CHECK_INTERVAL_MS;
    }
    createTemporaryPath(suffix) {
        this.temporaryFileSequence += 1;
        return `${this.config.filePath}.${process.pid}.${Date.now()}.${this.temporaryFileSequence}.${suffix}`;
    }
    writeUploadSnapshot(source) {
        const snapshotPath = this.createTemporaryPath('upload.ndjson');
        if (Buffer.byteLength(source) > Math.min(TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES)) return {
            status: 'failed'
        };
        assertTemporaryLogCapacity('text');
        const release = protectTemporaryLogPath(snapshotPath);
        this.snapshotReleases.set(snapshotPath, release);
        try {
            (0,external_node_fs_namespaceObject.writeFileSync)(snapshotPath, source, {
                encoding: 'utf8',
                flag: 'wx',
                mode: (/* inlined export .FILE_LOG_FILE_MODE */384)
            });
            (0,external_node_fs_namespaceObject.chmodSync)(snapshotPath, (/* inlined export .FILE_LOG_FILE_MODE */384));
            const snapshot = (0,external_node_fs_namespaceObject.statSync)(snapshotPath);
            this.uploadSnapshotPaths.add(snapshotPath);
            return {
                status: 'ready',
                snapshot: {
                    path: snapshotPath,
                    byteLength: snapshot.size
                }
            };
        } catch (error) {
            this.removeFileQuietly(snapshotPath);
            this.snapshotReleases.get(snapshotPath)?.();
            this.snapshotReleases.delete(snapshotPath);
            throw error;
        }
    }
    removeFileQuietly(path) {
        try {
            (0,external_node_fs_namespaceObject.rmSync)(path, {
                force: true
            });
            return true;
        } catch  {
            // File logging must never report its own cleanup failures.
            return false;
        }
    }
    get flushIntervalMs() {
        return resolvePositiveInteger(this.config.flushIntervalMs, (/* inlined export .DEFAULT_FILE_LOG_FLUSH_INTERVAL_MS */3000));
    }
    get maxAgeMs() {
        return resolvePositiveInteger(this.config.maxAgeMs, DEFAULT_FILE_LOG_MAX_AGE_MS);
    }
    get maxBytes() {
        return Math.min(FORMAL_LOG_MAX_BYTES, resolvePositiveInteger(this.config.maxBytes, DEFAULT_FILE_LOG_MAX_BYTES));
    }
    get retentionCheckLineCount() {
        return resolvePositiveInteger(this.config.retentionCheckLineCount, (/* inlined export .DEFAULT_FILE_LOG_RETENTION_CHECK_LINE_COUNT */300));
    }
    constructor(...args){
        super(...args), this.pendingLines = [], this.pendingBytes = 0, this.retentionRetryAt = 0, this.discardedEntries = 0, this.pendingEvicted = false, this.uploadSnapshotPaths = new Set(), this.snapshotReleases = new Map(), this.snapshotCleanupFailures = new Set(), this.lifetimeAbort = new AbortController(), this.failed = false, this.disposed = false, this.linesSinceRetentionCheck = 0, this.nextRetentionCheckAt = 0, this.temporaryFileSequence = 0;
    }
}
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], FileLogStore.prototype, "config", void 0);
__decorate([
    inject(FileLogRetention),
    __metadata("design:type", typeof FileLogRetention === "undefined" ? Object : FileLogRetention)
], FileLogStore.prototype, "retentionWorker", void 0);
__decorate([
    postConstruct(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FileLogStore.prototype, "initialize", null);
FileLogStore = __decorate([
    injectable()
], FileLogStore);

;

export { FileLogStore };
