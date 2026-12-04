import { FileLogUploadFailure } from './type';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { localLogSelection } from '../../../collection-policy/index';
import { promises_ } from '../../../../../preferences/modules/runtime/index';
import { toAcceptLanguage } from '../../../../../../../../../../language/src/index';
import { createClient } from '../../../../../../../../../../api-client/src/generated/client/client.gen';
import { requestWithSessionBearer } from '../../../../../../../../modules/session-bearer/request';
import { postV1ClientLogs } from '../../../../../../../../../../api-client/src/generated/sdk.gen';
import { FileLogStore } from '../../../file-store/index';
import { FileLogArchive } from '../archive/index';
import { AccountShellService } from '../../../../../account/index';
import { PreferencesShellService } from '../../../../../preferences/index';
import { FileLogUploadFileProvider } from './modules/upload-file-provider/index';
import { LogsContext } from '../../../context/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../../../consts/identifiers';
import { LogQueryWorker } from '../../../query-worker/index';
import { FileLogUploadRetryDelay } from './modules/retry-delay/index';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';




/// <reference path="../../../../../../../../typings/vars.d.ts" />




















class FileLogsUploader {
    async upload(options = {
        trigger: 'local_logs_upload'
    }) {
        let operation = 'device_identity';
        try {
            return await this.performUpload(options, (next)=>{
                operation = next;
            });
        } catch (error) {
            if (options.trigger === 'launch_crash') {
                throw new FileLogUploadFailure(operation, error);
            }
            throw error;
        }
    }
    async performUpload(options, enter) {
        const { signal } = options;
        const targetedDiagnostics = options.trigger === 'launch_crash' || options.trigger === 'telemetry_delivery';
        // Explicit uploads also flush buffered records before any authentication or network work.
        if (!targetedDiagnostics && options.trigger !== 'desktop_update_returned_to_source') {
            await this.store.flushForQuery();
        }
        this.assertNotCancelled(signal);
        const auth = await this.getUploadAuth(options);
        this.assertNotCancelled(signal);
        if (!auth && options.trigger === 'remote_logs_upload') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'Sign in to upload remote diagnostics.');
        }
        const deviceId = await this.context.getDeviceId();
        this.assertNotCancelled(signal);
        if (!deviceId) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The device identity is unavailable for local log upload.');
        }
        enter('snapshot');
        if (!targetedDiagnostics) {
            return await this.performWorkerUpload(options, auth, deviceId, enter);
        }
        const snapshotResult = this.createDiagnosticSnapshot(options);
        if (snapshotResult.status === 'empty') {
            return null;
        }
        if (snapshotResult.status === 'failed') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The local log store is unavailable for upload.');
        }
        const snapshot = snapshotResult.snapshot;
        let archiveResult;
        try {
            this.assertNotCancelled(signal);
            enter('archive');
            archiveResult = await this.archive.create(snapshot, signal);
            this.assertNotCancelled(signal);
            if (archiveResult.archives.length === 0) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The local log snapshot did not contain uploadable records.');
            }
            enter('upload');
            const context = this.createUploadContext(archiveResult, snapshot.byteLength, auth, deviceId, {}, options);
            return await this.uploadArchives(archiveResult.archives, context);
        } finally{
            if (archiveResult !== undefined) {
                try {
                    await archiveResult.remove();
                } catch  {
                // Log upload cleanup must never recursively report its own failure.
                }
            }
            try {
                this.store.removeUploadSnapshot(snapshot);
            } catch  {
            // The store owns its cleanup fuse; cleanup must never mask the upload result.
            }
        }
    }
    createDiagnosticSnapshot(options) {
        if (options.trigger === 'telemetry_delivery') {
            return this.store.createTelemetryDeliveryUploadSnapshot(options.telemetryEntries ?? []);
        }
        const launchSelection = localLogSelection(options.startTime);
        const entries = (options.diagnosticEntries ?? []).filter((entry)=>entry.time >= launchSelection.start && entry.time < launchSelection.end);
        return this.store.createDiagnosticUploadSnapshot(entries);
    }
    async performWorkerUpload(options, auth, deviceId, enter) {
        const result = await this.queryWorker.run({
            operation: 'archive',
            ...options.trigger === 'desktop_update_returned_to_source' ? {
                restartId: options.restartId,
                windowsRestart: options.windowsRestart
            } : {},
            allowFractionalTime: options.trigger !== 'remote_logs_upload',
            selection: options.trigger === 'remote_logs_upload' || options.trigger === 'desktop_update_returned_to_source' ? options.selection ?? {} : localLogSelection(options.startTime, options.reason)
        }, options.signal);
        try {
            this.assertNotCancelled(options.signal);
            if (result.archives.length === 0) {
                return null;
            }
            enter('upload');
            const automaticRestart = options.trigger === 'desktop_update_returned_to_source';
            const diagnostics = automaticRestart ? {} : await this.context.getUploadDiagnostics();
            const context = {
                ...this.createUploadContext(result, result.selectedBytes + (result.installerDiagnosticBytes ?? 0), auth, deviceId, diagnostics, options),
                selectedSourceBytes: result.selectedBytes,
                ...result.selectedStart === undefined ? {} : {
                    selectedStart: result.selectedStart
                },
                ...result.selectedEnd === undefined ? {} : {
                    selectedEnd: result.selectedEnd
                }
            };
            if (automaticRestart) {
                // Only the bounded, allowlisted attachment can be sent by an automatic report.
                const chunk = result.archives[0];
                if (!chunk || result.archives.length !== 1 || result.selectedBytes !== 0 || !result.installerDiagnosticBytes || result.installerDiagnosticBytes > 128 * 1024) {
                    throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Invalid update restart evidence.');
                }
                const bytes = await (0,promises_.readFile)(chunk.path);
                const hash = (0,external_node_crypto_.createHash)('sha256').update(options.restartId).update(this.config.appVersion).update(bytes).digest('hex');
                // Content-addressed UUIDv8. A lost HTTP response can safely replay the same batch.
                context.batchId = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
                context.originalFileName = 'desktop-update-diagnostics.zip';
            }
            return await this.uploadArchives(result.archives, context);
        } finally{
            try {
                await result.remove();
            } catch  {
            // Cleanup cannot replace a completed upload or the original network error.
            }
        }
    }
    async getUploadAuth(options) {
        if (options.trigger === 'launch_crash' || options.trigger === 'telemetry_delivery' || options.trigger === 'desktop_update_returned_to_source') {
            // Automatic diagnostic uploads use device-scoped intake and cannot start an auth refresh.
            return null;
        }
        try {
            return await this.account.getFreshAuthContext();
        } catch (error) {
            if (options.trigger === 'remote_logs_upload') {
                throw error;
            }
            // User-requested diagnostics must also work when refreshing a damaged session fails.
            return null;
        }
    }
    getUploadRuntime(options) {
        if (options.trigger === 'launch_crash' || options.trigger === 'desktop_update_returned_to_source') {
            return this.account.getStartupRuntimeSnapshot(this.context.readEnvironment(), this.config.platform);
        }
        return this.account.runtimeSnapshot;
    }
    async getUploadLanguage(options) {
        try {
            return await this.account.getRequestAcceptLanguage();
        } catch (error) {
            if (options.trigger !== 'launch_crash' && options.trigger !== 'desktop_update_returned_to_source') {
                throw error;
            }
            // Account routing may not be initialized yet; language cannot block crash diagnostics.
            return toAcceptLanguage( true ? 'zh' : 0);
        }
    }
    getUploadTrafficLane(auth) {
        if (auth !== null) {
            return auth.trafficLane;
        }
        try {
            return this.preferences.trafficLane.value ?? undefined;
        } catch  {
            // Unavailable routing preferences must not prevent anonymous diagnostics.
            return undefined;
        }
    }
    createUploadContext(archiveResult, sourceByteLength, auth, deviceId, diagnostics, options) {
        const runtime = this.getUploadRuntime(options);
        const environment = auth?.environment ?? runtime.environment;
        if (options.trigger === 'telemetry_delivery' && (environment !== runtime.environment || options.telemetryEntries?.some((entry)=>entry.runtime_environment !== environment))) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The telemetry upload environment changed.');
        }
        // Log archives use a direct client so caller cancellation reaches fetch and uploads are not
        // constrained by the account request timeout. Apply the desktop identity explicitly here.
        const headers = {
            'X-App-Version': this.config.appVersion,
            'X-Client-Platform': runtime.clientPlatform,
            'X-Device-Id': deviceId
        };
        const trafficLane = this.getUploadTrafficLane(auth);
        if (trafficLane) {
            headers['X-Traffic-Lane'] = trafficLane;
        }
        return {
            environment,
            batchId: (0,external_node_crypto_.randomUUID)(),
            chunkCount: archiveResult.archives.length,
            auth,
            apiBaseUrl: runtime.apiBaseUrl,
            headers,
            deviceId,
            diagnostics,
            options,
            originalFileName: archiveResult.originalFileName,
            sourceByteLength
        };
    }
    createUploadClient(context, archive, metadata) {
        const { apiBaseUrl, auth, headers, options } = context;
        const assertTelemetryEnvironment = ()=>{
            if (options.trigger === 'telemetry_delivery' && (this.account.runtimeSnapshot.environment !== context.environment || this.account.runtimeSnapshot.apiBaseUrl !== apiBaseUrl)) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The telemetry upload environment changed.');
            }
        };
        return createClient({
            baseUrl: apiBaseUrl,
            headers,
            redirect: 'error',
            fetch: async (input, init)=>{
                const request = new Request(input, init);
                const language = await this.getUploadLanguage(options);
                const requestHeaders = new Headers(request.headers);
                this.assertNotCancelled(options.signal);
                assertTelemetryEnvironment();
                requestHeaders.set('Accept-Language', language);
                if (!auth) {
                    return await globalThis.fetch(request, {
                        headers: requestHeaders
                    });
                }
                const assertDestination = ()=>{
                    assertTelemetryEnvironment();
                    if (new URL(request.url).origin !== new URL(apiBaseUrl).origin || this.account.runtimeSnapshot.apiBaseUrl !== apiBaseUrl || this.account.runtimeSnapshot.environment !== auth.environment) {
                        throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The log upload account changed.');
                    }
                };
                return await requestWithSessionBearer(this.account, auth, async (token, retry)=>{
                    const attemptHeaders = new Headers(requestHeaders);
                    attemptHeaders.set('Authorization', `Bearer ${token}`);
                    if (!retry) {
                        return await globalThis.fetch(request, {
                            headers: attemptHeaders,
                            redirect: 'error'
                        });
                    }
                    // Encoding a fresh FormData reopens the file-backed stream without buffering the ZIP.
                    const body = new FormData();
                    body.set('archive', archive);
                    body.set('metadata', metadata);
                    attemptHeaders.delete('Content-Type');
                    attemptHeaders.delete('Content-Length');
                    return await globalThis.fetch(request.url, {
                        method: 'POST',
                        headers: attemptHeaders,
                        body,
                        redirect: 'error',
                        signal: request.signal
                    });
                }, {
                    signal: request.signal,
                    assertCurrent: assertDestination
                });
            }
        });
    }
    async uploadArchives(archives, context) {
        const queue = [
            ...archives
        ].sort((left, right)=>right.chunkIndex - left.chunkIndex);
        const failures = [];
        const logIds = new Map();
        let nextQueueIndex = 0;
        let stopDequeuing = false;
        const chunkProgress = new Map();
        const totalSourceBytes = archives.reduce((total, archive)=>total + archive.sourceByteLength, 0);
        const onChunkProgress = (archive, progress)=>{
            const previous = chunkProgress.get(archive.chunkIndex) ?? 0;
            chunkProgress.set(archive.chunkIndex, Math.max(previous, progress));
            const transferred = archives.reduce((total, chunk)=>total + (chunkProgress.get(chunk.chunkIndex) ?? 0) * chunk.sourceByteLength, 0);
            this.notifyProgress(context.options.onProgress, transferred / Math.max(1, totalSourceBytes));
        };
        const worker = async ()=>{
            while(!stopDequeuing && nextQueueIndex < queue.length){
                const queueIndex = nextQueueIndex;
                nextQueueIndex += 1;
                const archive = queue[queueIndex];
                if (archive === undefined) {
                    return;
                }
                try {
                    const logId = await this.uploadArchiveWithRetry(archive, context, (progress)=>{
                        onChunkProgress(archive, progress);
                    });
                    this.assertNotCancelled(context.options.signal);
                    if (logId !== null) {
                        logIds.set(archive.chunkIndex, logId);
                    }
                    onChunkProgress(archive, 1);
                } catch (error) {
                    failures.push(interface_error_InterfaceError(error, 'The local log upload failed.'));
                    stopDequeuing = true;
                }
            }
        };
        const workerCount = Math.min((/* inlined export .FILE_LOG_UPLOAD_CONCURRENCY */3), queue.length);
        const workers = [];
        for(let index = 0; index < workerCount; index += 1){
            workers.push(worker());
        }
        await Promise.all(workers);
        this.assertNotCancelled(context.options.signal);
        const failure = failures[0];
        if (failure !== undefined) {
            throw failure;
        }
        for (const archive of queue){
            const logId = logIds.get(archive.chunkIndex);
            if (logId !== undefined) {
                return logId;
            }
        }
        return null;
    }
    async uploadArchiveWithRetry(archive, context, onProgress) {
        for(let attempt = 1; attempt <= (/* inlined export .FILE_LOG_UPLOAD_MAX_ATTEMPTS */3); attempt += 1){
            this.assertNotCancelled(context.options.signal);
            try {
                return await this.uploadArchive(archive, context, onProgress);
            } catch (error) {
                this.assertNotCancelled(context.options.signal);
                const normalized = interface_error_InterfaceError(error, 'The local log upload failed.');
                if (attempt >= (/* inlined export .FILE_LOG_UPLOAD_MAX_ATTEMPTS */3) || !this.isRetryable(normalized)) {
                    throw normalized;
                }
                await this.retryDelay.wait(attempt);
            }
        }
        return null;
    }
    async uploadArchive(archiveChunk, context, onProgress) {
        const { remoteUploadRequestId, signal, trigger } = context.options;
        this.assertNotCancelled(signal);
        const archive = await this.uploadFileProvider.create(archiveChunk.path, archiveChunk.fileName, (progress)=>{
            // Reserve the final portion until the server confirms this chunk is persisted.
            onProgress(progress * 0.95);
        });
        const metadata = JSON.stringify({
            app_version: this.config.appVersion,
            batch_id: context.batchId,
            chunk_count: context.chunkCount,
            chunk_index: archiveChunk.chunkIndex,
            chunk_source_bytes: String(archiveChunk.sourceByteLength),
            device_id: context.deviceId,
            environment: context.environment,
            original_filename: context.originalFileName,
            platform: this.config.platform,
            screen: trigger === 'telemetry_delivery' ? 'telemetry_delivery' : 'desktop_logs',
            severity: trigger === 'telemetry_delivery' || trigger === 'desktop_update_returned_to_source' ? 'warning' : 'info',
            ...trigger === 'telemetry_delivery' ? {
                entry_count: context.options.telemetryEntries?.length ?? 0
            } : {},
            ...context.options.trigger === 'desktop_update_returned_to_source' ? {
                restart_id: context.options.restartId
            } : {},
            source_bytes: String(context.sourceByteLength),
            trigger,
            ...context.diagnostics,
            ...remoteUploadRequestId ? {
                remote_upload_request_id: remoteUploadRequestId
            } : {},
            ...context.options.selection === undefined ? {} : {
                log_protocol_version: 2,
                ...context.options.selection.start === undefined ? {} : {
                    requested_start: context.options.selection.start
                },
                ...context.options.selection.end === undefined ? {} : {
                    requested_end: context.options.selection.end
                },
                ...context.options.selection.limit === undefined ? {} : {
                    requested_limit_kb: context.options.selection.limit
                },
                selected_start: context.selectedStart,
                selected_end: context.selectedEnd,
                selected_source_bytes: context.selectedSourceBytes ?? context.sourceByteLength
            }
        });
        let result;
        try {
            result = await postV1ClientLogs({
                body: {
                    archive,
                    metadata
                },
                client: this.createUploadClient(context, archive, metadata),
                signal
            });
        } catch (error) {
            this.assertNotCancelled(signal);
            throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'The local log upload failed.', {
                cause: error
            });
        }
        this.assertNotCancelled(signal);
        if (result.response?.ok) {
            const data = result.data;
            let logId = data?.id.trim();
            if (trigger !== 'remote_logs_upload' && data && 'uploadId' in data) {
                const uploadId = data.uploadId;
                if (typeof uploadId === 'string' && uploadId.trim().length > 0) {
                    logId = uploadId.trim();
                }
            }
            if (!logId) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'The log upload response did not include an upload ID.');
            }
            return logId;
        }
        const status = result.response?.status;
        const suffix = status === undefined ? '' : ` (HTTP ${status})`;
        const cause = 'error' in result ? result.error : undefined;
        if (!result.response && cause instanceof interface_error_InterfaceError) {
            throw cause;
        }
        throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, `The local log upload failed${suffix}.`, {
            cause,
            status
        });
    }
    notifyProgress(onProgress, progress) {
        if (onProgress === undefined) {
            return;
        }
        try {
            onProgress(progress);
        } catch  {
        // Progress observation must not change the upload result.
        }
    }
    isRetryable(error) {
        if (error.code !== base_InterfaceErrorCode.NetworkError) {
            return false;
        }
        const status = error.status;
        if (status === undefined) {
            return true;
        }
        return status === 408 || status === 425 || status === 429 || status >= 500;
    }
    assertNotCancelled(signal) {
        if (signal?.aborted) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The local log upload was cancelled.');
        }
    }
}
__decorate([
    inject(FileLogStore),
    __metadata("design:type", typeof FileLogStore === "undefined" ? Object : FileLogStore)
], FileLogsUploader.prototype, "store", void 0);
__decorate([
    inject(FileLogArchive),
    __metadata("design:type", typeof FileLogArchive === "undefined" ? Object : FileLogArchive)
], FileLogsUploader.prototype, "archive", void 0);
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], FileLogsUploader.prototype, "account", void 0);
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], FileLogsUploader.prototype, "preferences", void 0);
__decorate([
    inject(FileLogUploadFileProvider),
    __metadata("design:type", typeof FileLogUploadFileProvider === "undefined" ? Object : FileLogUploadFileProvider)
], FileLogsUploader.prototype, "uploadFileProvider", void 0);
__decorate([
    inject(LogsContext),
    __metadata("design:type", typeof LogsContext === "undefined" ? Object : LogsContext)
], FileLogsUploader.prototype, "context", void 0);
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], FileLogsUploader.prototype, "config", void 0);
__decorate([
    inject(LogQueryWorker),
    __metadata("design:type", typeof LogQueryWorker === "undefined" ? Object : LogQueryWorker)
], FileLogsUploader.prototype, "queryWorker", void 0);
__decorate([
    inject(FileLogUploadRetryDelay),
    __metadata("design:type", typeof FileLogUploadRetryDelay === "undefined" ? Object : FileLogUploadRetryDelay)
], FileLogsUploader.prototype, "retryDelay", void 0);
FileLogsUploader = __decorate([
    injectable()
], FileLogsUploader);

;

export { FileLogsUploader };
