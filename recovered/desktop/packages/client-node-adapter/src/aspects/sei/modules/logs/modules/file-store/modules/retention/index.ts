import { registerTemporaryLogStore } from '../../../temporary-files/index';
import { assertTemporaryLogCapacity } from '../../../temporary-files/index';
import { FILE_LOG_RETENTION_WORKER_SOURCE } from './worker-source';
import { TEMPORARY_LOG_MAX_BYTES } from '../../../storage-policy/consts';
import { LOCAL_LOG_COLLECTION_BYTES } from '../../../collection-policy/index';
import { FORMAL_LOG_MAX_BYTES } from '../../../storage-policy/consts';
import { protectTemporaryLogPath } from '../../../temporary-files/index';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { promises_ } from '../../../../../preferences/modules/runtime/index';
import { cleanupTemporaryLogs } from '../../../temporary-files/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../../../consts/identifiers';
import * as external_node_worker_threads_ from 'node:worker_threads';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















class FileLogRetention {
    get isCommitting() {
        return this.commitOwner !== undefined;
    }
    async run(options) {
        const { temporaryPath, cutoffTime, maxBytes, snapshot, signal } = options;
        registerTemporaryLogStore(this.config.filePath);
        assertTemporaryLogCapacity(snapshot ? 'text' : 'rotation');
        const worker = new external_node_worker_threads_.Worker(new URL(`data:text/javascript,${encodeURIComponent(FILE_LOG_RETENTION_WORKER_SOURCE)}`), {
            workerData: {
                filePath: this.config.filePath,
                temporaryPath,
                cutoffTime,
                maxBytes: snapshot ? Math.min(maxBytes, TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES) : Math.min(maxBytes, FORMAL_LOG_MAX_BYTES),
                snapshot
            }
        });
        const release = protectTemporaryLogPath(temporaryPath);
        let abort;
        let completed = false;
        let commitTimeout;
        let result;
        try {
            result = await new Promise((resolve, reject)=>{
                let attempts = 0;
                let settled = false;
                const fail = ()=>{
                    settled = true;
                    reject(interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Local log cleanup was interrupted.'));
                };
                abort = ()=>{
                    settled = true;
                    reject(interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'Local log cleanup was cancelled.'));
                };
                worker.on('message', (message)=>{
                    if (settled) {
                        return;
                    }
                    if (signal?.aborted) {
                        abort?.();
                        return;
                    }
                    try {
                        if (snapshot) {
                            settled = true;
                            resolve(message);
                            return;
                        }
                        const current = (0,external_node_fs_namespaceObject.statSync)(this.config.filePath);
                        const { source } = message;
                        const sameFile = current.dev === source.dev && current.ino === source.ino;
                        if (sameFile && current.size === source.size && current.mtimeMs === source.mtimeMs) {
                            if (message.changed) {
                                (0,external_node_fs_namespaceObject.renameSync)(temporaryPath, this.config.filePath);
                            }
                            settled = true;
                            resolve(message);
                            return;
                        }
                        if (sameFile && current.size > source.size && attempts < 8) {
                            attempts += 1;
                            if (this.commitOwner !== worker) {
                                this.commitOwner = worker;
                                commitTimeout = setTimeout(fail, 2000);
                            }
                            worker.postMessage('catch-up');
                            return;
                        }
                        fail();
                    } catch  {
                        fail();
                    }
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
            completed = true;
        } finally{
            if (this.commitOwner === worker) {
                this.commitOwner = undefined;
            }
            if (commitTimeout !== undefined) {
                clearTimeout(commitTimeout);
            }
            if (abort) {
                signal?.removeEventListener('abort', abort);
            }
            try {
                await worker.terminate();
                if (!snapshot || !completed || signal?.aborted) {
                    await (0,promises_.rm)(temporaryPath, {
                        force: true,
                        recursive: true,
                        maxRetries: 3,
                        retryDelay: 50
                    });
                }
            } finally{
                release();
                cleanupTemporaryLogs();
            }
        }
        if (signal?.aborted) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'Local log cleanup was cancelled.');
        }
        return result;
    }
}
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], FileLogRetention.prototype, "config", void 0);
FileLogRetention = __decorate([
    injectable()
], FileLogRetention);

;

export { FileLogRetention };
