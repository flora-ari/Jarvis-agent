import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { registerTemporaryLogStore } from '../temporary-files/index';
import { assertTemporaryLogCapacity } from '../temporary-files/index';
import { cleanupTemporaryLogs } from '../temporary-files/index';
import { promises_ } from '../../../preferences/modules/runtime/index';
import { protectTemporaryLogPath } from '../temporary-files/index';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { collectMacRestartArchive } from './mac-restart-archive';
import { collectWindowsUpgradeArchive } from './windows-upgrade-archive';
import { collectRestartJournalArchive } from './restart-archive';
import { LOG_QUERY_WORKER_SOURCE } from './worker-source';
import { TEMPORARY_LOG_MAX_BYTES } from '../storage-policy/consts';
import { LOCAL_LOG_COLLECTION_BYTES } from '../collection-policy/index';
import { FILE_LOG_ARCHIVE_TARGET_SOURCE_BYTES } from '../file/modules/archive/consts';
import { resolvePositiveInteger } from '../file-store/utils';
import { DEFAULT_FILE_LOG_MAX_AGE_MS } from '../file-store/consts';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import * as external_node_path_ from 'node:path';
import * as external_node_os_namespaceObject from 'node:os';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_worker_threads_ from 'node:worker_threads';
import { __decorate, __param, __metadata } from 'tslib';
import { injectable, inject } from 'inversify';
























class LogQueryWorker {
    constructor(config){
        this.config = config;
    }
    async run(request, signal) {
        if (signal?.aborted) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The log query was cancelled.');
        }
        registerTemporaryLogStore(this.config.filePath);
        if (request.operation !== 'aggregate') assertTemporaryLogCapacity(request.operation === 'source' ? 'text' : 'archive');
        else cleanupTemporaryLogs(true);
        const directory = await (0,promises_.mkdtemp)((0,external_node_path_.join)((0,external_node_os_namespaceObject.tmpdir)(), `today-client-logs-query-${process.pid}-`));
        const sourcePath = request.operation === 'source' ? `${this.config.filePath}.${process.pid}.${(0,external_node_crypto_.randomUUID)()}.upload.ndjson` : undefined;
        const releaseDirectory = protectTemporaryLogPath(directory);
        const releaseSource = sourcePath ? protectTemporaryLogPath(sourcePath) : undefined;
        const remove = async ()=>{
            try {
                const results = await Promise.allSettled([
                    (0,promises_.rm)(directory, {
                        force: true,
                        recursive: true,
                        maxRetries: 3,
                        retryDelay: 50
                    }),
                    ...sourcePath ? [
                        (0,promises_.rm)(sourcePath, {
                            force: true,
                            recursive: true,
                            maxRetries: 3,
                            retryDelay: 50
                        })
                    ] : []
                ]);
                const failure = results.find((result)=>result.status === 'rejected');
                if (failure?.status === 'rejected') throw failure.reason;
            } finally{
                releaseDirectory();
                releaseSource?.();
                cleanupTemporaryLogs(true);
            }
        };
        try {
            if (sourcePath) {
                await (0,promises_.mkdir)((0,external_node_path_.dirname)(sourcePath), {
                    recursive: true
                });
            }
            const result = await this.execute(request, directory, signal, sourcePath);
            return {
                ...result,
                originalFileName: 'today-desktop-logs.zip',
                remove
            };
        } catch (error) {
            try {
                await remove();
            } catch  {
            /* Visible leftovers remain charged for later admission. */ }
            throw error;
        }
    }
    async execute(request, directory, signal, outputSourcePath) {
        const macRestartEvidence = request.operation === 'archive' && this.config.platform === base_ClientRuntimePlatform.MacOS && this.config.macUpdateArchivePaths ? await collectMacRestartArchive(this.config.macUpdateArchivePaths, this.config.releaseChannel ?? 'default', request) : undefined;
        const windowsRestartEvidence = request.operation === 'archive' && this.config.platform === base_ClientRuntimePlatform.Windows && request.windowsRestart && request.windowsRestart.upgrade_funnel_id === request.restartId ? await collectWindowsUpgradeArchive(request.windowsRestart) : undefined;
        const restartJournalEvidence = request.operation === 'archive' && !macRestartEvidence && !windowsRestartEvidence && this.config.updateRestartUserData ? collectRestartJournalArchive(this.config.updateRestartUserData, this.config.releaseChannel ?? 'default', request) : undefined;
        if (signal?.aborted) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The log query was cancelled.');
        }
        const worker = new external_node_worker_threads_.Worker(new URL(`data:text/javascript,${encodeURIComponent(LOG_QUERY_WORKER_SOURCE)}`), {
            workerData: {
                ...request,
                macRestartEvidence,
                windowsRestartEvidence,
                restartJournalEvidence,
                temporaryMaxBytes: Math.min(TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES),
                archiveMaxBytes: TEMPORARY_LOG_MAX_BYTES,
                installerDiagnosticsRoots: request.operation === 'archive' && request.restartId === undefined && this.config.platform === base_ClientRuntimePlatform.Windows ? this.config.installerDiagnosticsRoots : undefined,
                filePath: this.config.filePath,
                directory,
                chunkBytes: request.operation === 'zip' ? request.maximumBytes : FILE_LOG_ARCHIVE_TARGET_SOURCE_BYTES,
                outputSourcePath,
                minimumTime: Date.now() - resolvePositiveInteger(this.config.maxAgeMs, DEFAULT_FILE_LOG_MAX_AGE_MS)
            }
        });
        let abort;
        try {
            return await new Promise((resolve, reject)=>{
                abort = ()=>{
                    reject(interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The log query was cancelled.'));
                };
                const fail = ()=>{
                    reject(interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The retained logs could not be read.'));
                };
                worker.once('message', (result)=>{
                    resolve(result);
                });
                worker.once('error', fail);
                worker.once('exit', fail);
                signal?.addEventListener('abort', abort, {
                    once: true
                });
                if (signal?.aborted) {
                    abort();
                }
            });
        } finally{
            if (abort) {
                signal?.removeEventListener('abort', abort);
            }
            await worker.terminate();
        }
    }
}
LogQueryWorker = __decorate([
    injectable(),
    __param(0, inject(CLIENT_NODE_LOGS_CONFIG)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [
        Object
    ])
], LogQueryWorker);

;

export { LogQueryWorker };
