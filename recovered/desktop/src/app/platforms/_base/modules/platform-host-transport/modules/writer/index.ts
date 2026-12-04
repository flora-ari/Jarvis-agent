import { node_main } from '../../../../index';
import { PLATFORM_HOST_MAX_MESSAGE_BYTES } from '../../consts';
import { asError } from '../../utils';
import { PlatformHostDiagnostics } from '../diagnostics/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class NdjsonMessageWriter extends node_main.AbstractMessageWriter {
    connect(output) {
        if (this.output) {
            throw new Error('NDJSON message writer can only connect once');
        }
        this.output = output;
        output.once('close', this.handleClose);
        output.on('error', this.handleError);
    }
    async write(message) {
        const previous = this.tail;
        let release;
        this.tail = new Promise((resolve)=>{
            release = resolve;
        });
        await previous;
        try {
            await this.writeMessage(message);
        } finally{
            release();
        }
    }
    end() {
        if (this.ended) {
            return;
        }
        this.ended = true;
        this.output?.end();
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        // A failed write invokes its callback before the stream emits 'error'. RPC disposal
        // can happen inside that callback, so keep consuming stream errors until 'close'.
        super.dispose();
    }
    async writeMessage(message) {
        const output = this.output;
        if (!output) {
            throw new Error('NDJSON message writer is not connected');
        }
        if (this.ended || this.disposed) {
            throw new Error('Platform host NDJSON writer is closed');
        }
        let payload;
        try {
            payload = Buffer.from(`${JSON.stringify(message)}\n`, 'utf8');
        } catch (error) {
            const normalized = new Error('Failed to encode platform host JSON-RPC message', {
                cause: error
            });
            this.errorCount += 1;
            this.fireError(normalized, message, this.errorCount);
            throw normalized;
        }
        if (payload.length - 1 > PLATFORM_HOST_MAX_MESSAGE_BYTES) {
            const error = new Error('Platform host JSON-RPC message exceeds the size limit');
            this.errorCount += 1;
            this.fireError(error, message, this.errorCount);
            throw error;
        }
        try {
            // Correlate only the startup handshake; IDs remain private and params are never inspected.
            this.diagnostics.requested(message);
        } catch  {
        // Request observation must not change the write or its original error.
        }
        await new Promise((resolve, reject)=>{
            output.write(payload, (error)=>{
                if (!error) {
                    try {
                        this.diagnostics.written(message);
                    } catch  {
                    // Optional write observation must not strand an already-written request.
                    }
                    resolve();
                    return;
                }
                if (!this.disposed) {
                    this.errorCount += 1;
                    this.fireError(error, message, this.errorCount);
                }
                reject(error);
            });
        });
    }
    constructor(...args){
        super(...args), this.errorCount = 0, this.ended = false, this.disposed = false, this.tail = Promise.resolve(), this.handleClose = ()=>{
            this.output?.removeListener('error', this.handleError);
            if (this.disposed) {
                return;
            }
            this.fireClose();
        }, this.handleError = (error)=>{
            if (this.disposed) {
                return;
            }
            this.errorCount += 1;
            this.fireError(asError(error), undefined, this.errorCount);
        };
    }
}
__decorate([
    inject(PlatformHostDiagnostics),
    __metadata("design:type", typeof PlatformHostDiagnostics === "undefined" ? Object : PlatformHostDiagnostics)
], NdjsonMessageWriter.prototype, "diagnostics", void 0);
NdjsonMessageWriter = __decorate([
    injectable()
], NdjsonMessageWriter);

;

export { NdjsonMessageWriter };
