import { node_main } from '../../../../index';
import { PLATFORM_HOST_MAX_MESSAGE_BYTES } from '../../consts';
import { getPlatformHostRuntimeJsonParseContext } from '../diagnostics/utils';
import { getPlatformHostRuntimeMessageContext } from '../diagnostics/utils';
import { PLATFORM_HOST_READ_FAILURE_MESSAGES } from './consts';
import { PlatformHostDiagnostics } from '../diagnostics/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class NdjsonMessageReader extends node_main.AbstractMessageReader {
    closeInput(source) {
        if (this.closed) {
            return;
        }
        this.closed = true;
        try {
            this.diagnostics.observeConnectionEvent(source);
        } catch  {
        // Observing EOF must not prevent the RPC close notification.
        }
        if (!this.failed && this.buffer.length > 0) {
            this.fail('unterminated_frame', new Error('Incomplete NDJSON frame'));
        }
        this.fireClose();
    }
    connect(input) {
        if (this.input) {
            throw new Error('NDJSON message reader can only connect once');
        }
        this.input = input;
    }
    listen(callback) {
        if (this.callback) {
            throw new Error('NDJSON message reader can only listen once');
        }
        const input = this.input;
        if (!input) {
            throw new Error('NDJSON message reader is not connected');
        }
        this.callback = callback;
        input.on('data', this.handleData);
        input.once('end', this.handleEnd);
        input.once('close', this.handleClose);
        input.once('error', this.handleError);
        return node_main.Disposable.create(()=>this.detach());
    }
    dispose() {
        this.detach();
        this.buffer = Buffer.alloc(0);
        this.bufferFragments = 0;
        this.callback = undefined;
        super.dispose();
    }
    bufferRemainder(remainder) {
        const nextLength = this.buffer.length + remainder.length;
        const nextFragments = Math.min(65535, this.bufferFragments + Number(remainder.length > 0));
        let endsWithCarriageReturn = this.buffer.at(-1) === 0x0d;
        if (remainder.length > 0) {
            endsWithCarriageReturn = remainder.at(-1) === 0x0d;
        }
        if (nextLength > PLATFORM_HOST_MAX_MESSAGE_BYTES + 1 || nextLength === PLATFORM_HOST_MAX_MESSAGE_BYTES + 1 && !endsWithCarriageReturn) {
            this.fail('frame_limit', new RangeError('NDJSON frame limit exceeded'), {
                ...this.currentFrameContext(),
                bytes: nextLength,
                fragments: nextFragments
            });
            return;
        }
        this.bufferFragments = nextFragments;
        if (this.buffer.length === 0) {
            this.buffer = Buffer.from(remainder);
            return;
        }
        this.buffer = Buffer.concat([
            this.buffer,
            remainder
        ], nextLength);
    }
    consumeLine(segment) {
        const encodedLength = this.buffer.length + segment.length;
        const fragments = Math.min(65535, this.bufferFragments + Number(segment.length > 0));
        let endsWithCarriageReturn = this.buffer.at(-1) === 0x0d;
        if (segment.length > 0) {
            endsWithCarriageReturn = segment.at(-1) === 0x0d;
        }
        let messageLength = encodedLength;
        if (endsWithCarriageReturn) {
            messageLength -= 1;
        }
        if (messageLength > PLATFORM_HOST_MAX_MESSAGE_BYTES) {
            this.fail('frame_limit', new RangeError('NDJSON frame limit exceeded'), {
                ...this.currentFrameContext(),
                bytes: messageLength,
                fragments
            });
            return;
        }
        let line = segment;
        if (this.buffer.length > 0) {
            line = Buffer.concat([
                this.buffer,
                segment
            ], encodedLength);
        }
        this.buffer = Buffer.alloc(0);
        this.bufferFragments = 0;
        if (endsWithCarriageReturn) {
            line = line.subarray(0, -1);
        }
        if (line.length === 0) {
            return;
        }
        this.sequence = Math.min(0x7fffffff, this.sequence + 1);
        const frame = {
            bytes: line.length,
            fragments,
            sequence: this.sequence
        };
        let decoded;
        try {
            decoded = new TextDecoder('utf-8', {
                fatal: true
            }).decode(line);
        } catch (error) {
            this.fail('utf8_decode', error, frame);
            return;
        }
        let message;
        try {
            message = JSON.parse(decoded);
        } catch (error) {
            this.fail('json_parse', error, frame, {
                shape: 'unparsed'
            }, getPlatformHostRuntimeJsonParseContext(error, decoded));
            return;
        }
        if (typeof message !== 'object' || message === null || Array.isArray(message)) {
            this.fail('message_shape', new TypeError('JSON-RPC message must be an object'), frame, {
                shape: 'other'
            });
            return;
        }
        let context = getPlatformHostRuntimeMessageContext(message);
        this.observe('message_received', ()=>{
            context = this.diagnostics.inspectRuntimeMessage(message);
            this.diagnostics.received(message);
        }, frame);
        try {
            this.callback?.(message);
        } catch (error) {
            this.fail('consumer_callback', error, frame, context);
        }
    }
    currentFrameContext() {
        return {
            bytes: this.buffer.length,
            fragments: this.bufferFragments,
            sequence: Math.min(0x7fffffff, this.sequence + 1)
        };
    }
    observe(operation, action, frame = this.currentFrameContext()) {
        try {
            action();
        } catch (error) {
            try {
                this.diagnostics.recordRuntimeObserverFailure(operation, error, frame);
            } catch  {
            // Optional diagnostics cannot reject a healthy protocol frame.
            }
        }
    }
    detach() {
        const input = this.input;
        if (!input) {
            return;
        }
        input.removeListener('data', this.handleData);
        input.removeListener('end', this.handleEnd);
        input.removeListener('close', this.handleClose);
        input.removeListener('error', this.handleError);
    }
    fail(stage, cause, frame = this.currentFrameContext(), message = {
        shape: 'unparsed'
    }, jsonParse) {
        if (this.failed) {
            return;
        }
        this.failed = true;
        this.detach();
        try {
            this.diagnostics.recordRuntimeReadFailure(stage, cause, frame, message, jsonParse);
        } catch  {
        // A diagnostic failure must not replace the original transport failure.
        }
        this.fireError(new Error(PLATFORM_HOST_READ_FAILURE_MESSAGES[stage], {
            cause
        }));
    }
    constructor(...args){
        super(...args), this.buffer = Buffer.alloc(0), this.bufferFragments = 0, this.sequence = 0, this.closed = false, this.failed = false, this.handleEnd = ()=>this.closeInput('reader_end'), this.handleClose = ()=>this.closeInput('reader_close'), this.handleData = (chunk)=>{
            if (this.failed || this.closed) {
                return;
            }
            let data = Buffer.from(chunk);
            if (Buffer.isBuffer(chunk)) {
                data = chunk;
            }
            if (data.length > 0) {
                this.observe('output_observed', ()=>{
                    this.diagnostics.outputObserved('stdout');
                });
            }
            let offset = 0;
            while(offset < data.length && !this.failed){
                const newlineIndex = data.indexOf(0x0a, offset);
                if (newlineIndex < 0) {
                    this.bufferRemainder(data.subarray(offset));
                    return;
                }
                this.consumeLine(data.subarray(offset, newlineIndex));
                offset = newlineIndex + 1;
            }
        }, this.handleError = (error)=>{
            this.fail('stream_error', error);
        };
    }
}
__decorate([
    inject(PlatformHostDiagnostics),
    __metadata("design:type", typeof PlatformHostDiagnostics === "undefined" ? Object : PlatformHostDiagnostics)
], NdjsonMessageReader.prototype, "diagnostics", void 0);
NdjsonMessageReader = __decorate([
    injectable()
], NdjsonMessageReader);

;

export { NdjsonMessageReader };
