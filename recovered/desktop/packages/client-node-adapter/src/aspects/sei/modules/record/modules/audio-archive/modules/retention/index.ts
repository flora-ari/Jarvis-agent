import { AUDIO_ARCHIVE_RETENTION_WORKER_SOURCE } from './worker-source';
import { AdapterLogger } from '../../../../../../../../base/logger/index';
import * as external_node_worker_threads_ from 'node:worker_threads';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class RecordAudioArchiveRetention {
    schedule(directoryPath, nowEpochMs) {
        this.pending = {
            directoryPath,
            nowEpochMs
        };
        if (!this.running) {
            this.drain();
        }
    }
    /** The worker is a transient resource parameterized by the archive directory and cutoff. */ async run(request) {
        const sourceUrl = new URL(`data:text/javascript,${encodeURIComponent(AUDIO_ARCHIVE_RETENTION_WORKER_SOURCE)}`);
        const worker = new external_node_worker_threads_.Worker(sourceUrl, {
            workerData: request
        });
        return await new Promise((resolve, reject)=>{
            let received = false;
            worker.once('message', (result)=>{
                received = true;
                resolve(result);
            });
            worker.once('error', reject);
            worker.once('exit', (code)=>{
                if (!received) {
                    reject(new Error(`Recording archive cleanup exited before completion (${code}).`));
                }
            });
            // Adding a message listener references the underlying port again, so detach only after
            // every listener is installed. Retention must never keep the application alive at exit.
            worker.unref();
        });
    }
    async drain() {
        this.running = true;
        try {
            while(this.pending){
                const request = this.pending;
                this.pending = undefined;
                try {
                    await this.run(request);
                } catch  {
                    this.logger.warn('record.archive', 'Recording archive retention could not complete.');
                }
            }
        } finally{
            this.running = false;
        }
    }
    constructor(){
        this.running = false;
    }
}
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], RecordAudioArchiveRetention.prototype, "logger", void 0);
RecordAudioArchiveRetention = __decorate([
    injectable()
], RecordAudioArchiveRetention);

;

export { RecordAudioArchiveRetention };
