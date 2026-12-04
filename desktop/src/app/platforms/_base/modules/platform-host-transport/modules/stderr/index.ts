import { formatPlatformHostStderrLine } from './utils';
import { PlatformHostLogger } from '../logger/index';
import { PlatformHostDiagnostics } from '../diagnostics/index';
import * as external_node_string_decoder_namespaceObject from 'node:string_decoder';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class PlatformHostStderr {
    /** Private Main-only artifact source; raw output never enters a diagnostic snapshot. */ getFatalStderr() {
        if (!this.fatalCaptureEnabled || this.fatalObservedAt === undefined) {
            return undefined;
        }
        let text = this.fatalTail.toString('utf8');
        // A byte-bounded tail may start inside a UTF-8 sequence; replacement characters
        // must not make the encoded private artifact exceed its byte limit.
        while(Buffer.byteLength(text, 'utf8') > (/* inlined export .PLATFORM_HOST_FATAL_STDERR_BYTES */65536)){
            text = text.slice(1);
        }
        return text;
    }
    getFatalCaptureRemainingMs() {
        if (!this.launchCapture || !this.fatalCaptureEnabled || this.fatalObservedAt === undefined) {
            return 0;
        }
        return Math.max(0, 10000 - (performance.now() - this.fatalObservedAt));
    }
    completeLaunchCapture() {
        if (!this.launchCapture) {
            return;
        }
        this.launchCapture = false;
        this.fatalTail = Buffer.alloc(0);
        this.fatalObservedAt = undefined;
        this.fatalWallTime = undefined;
        this.fatalKind = undefined;
        this.fatalPhase = undefined;
        this.fatalHResult = undefined;
        this.fatalAfterTerminationRequested = undefined;
        this.tailTruncated = false;
        this.suppressFatalOutput = false;
        this.unexpectedExitDrain = false;
        this.unrecognizedStartupStderr = false;
    }
    getRuntimeDiagnostics() {
        if (!this.fatalCaptureEnabled) {
            return {};
        }
        return {
            nativeHostFatalStderrObserved: this.fatalObservedAt !== undefined,
            ...this.fatalObservedAt === undefined ? {} : {
                nativeHostFatalStderrPhase: this.fatalPhase,
                nativeHostFatalStderrKind: this.fatalKind,
                nativeHostFatalStderrAt: this.fatalWallTime,
                nativeHostFatalStderrAfterTerminationRequested: this.fatalAfterTerminationRequested,
                nativeHostFatalStderrBytes: this.fatalTail.length,
                nativeHostFatalStderrTruncated: this.tailTruncated,
                ...this.fatalHResult === undefined ? {} : {
                    nativeHostFatalStderrHResult: this.fatalHResult
                }
            }
        };
    }
    /** Preserve independently drained stderr when a failed transport initiates cleanup. */ beginUnexpectedExitDrain() {
        if (this.fatalCaptureEnabled && !this.diagnostics.getSnapshot().nativeHostTerminationRequested) {
            this.unexpectedExitDrain = true;
            if (this.launchCapture && this.fatalObservedAt === undefined && this.unrecognizedStartupStderr && this.fatalTail.length > 0) {
                this.fatalObservedAt = performance.now();
                this.fatalWallTime = Date.now();
                this.fatalAfterTerminationRequested = false;
                this.fatalPhase = 'startup';
                this.fatalKind = 'unexpected_exit_stderr';
            }
        }
    }
    captureTail(chunk) {
        if (!this.fatalCaptureEnabled) {
            return;
        }
        if (this.diagnostics.getSnapshot().nativeHostTerminationRequested && this.fatalObservedAt === undefined && !this.unexpectedExitDrain) {
            return;
        }
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
        this.tailTruncated ||= this.fatalTail.length + bytes.length > (/* inlined export .PLATFORM_HOST_FATAL_STDERR_BYTES */65536);
        const tail = bytes.subarray(Math.max(0, bytes.length - (/* inlined export .PLATFORM_HOST_FATAL_STDERR_BYTES */65536)));
        const retained = this.fatalTail.subarray(Math.max(0, this.fatalTail.length + tail.length - (/* inlined export .PLATFORM_HOST_FATAL_STDERR_BYTES */65536)));
        this.fatalTail = Buffer.concat([
            retained,
            tail
        ]);
    }
    connect(input, logPrefix, startupStderrObserver) {
        if (this.input) {
            throw new Error('Platform host stderr can only connect once');
        }
        this.input = input;
        this.logPrefix = logPrefix;
        this.startupStderrObserver = startupStderrObserver;
        this.fatalCaptureEnabled = logPrefix === 'windows-platform-host';
        input.on('data', this.handleData);
        input.once('end', this.handleEnd);
    }
    detach() {
        const input = this.input;
        if (!input) {
            return;
        }
        input.removeListener('data', this.handleData);
        input.removeListener('end', this.handleEnd);
    }
    flush(line) {
        const logPrefix = this.logPrefix;
        if (!logPrefix) {
            return;
        }
        const trimmed = line.trimEnd();
        const initializationFailure = /^Failed to create CoreCLR, HRESULT: 0x([0-9a-fA-F]{8})$/u.exec(trimmed);
        if (logPrefix === 'windows-platform-host' && (/^(?:Fatal error\.|Process terminated\.|Unhandled exception\.)(?:$| )/u.test(trimmed) || initializationFailure !== null)) {
            this.suppressFatalOutput = true;
            if (this.fatalCaptureEnabled && this.fatalObservedAt === undefined && (!this.diagnostics.getSnapshot().nativeHostTerminationRequested || this.unexpectedExitDrain)) {
                this.fatalObservedAt = performance.now();
                this.fatalWallTime = Date.now();
                this.fatalAfterTerminationRequested = this.diagnostics.getSnapshot().nativeHostTerminationRequested;
                this.fatalPhase = this.launchCapture ? 'startup' : 'runtime';
                this.fatalKind = trimmed.startsWith('Failed to create CoreCLR, HRESULT:') ? 'coreclr_start_failed' : trimmed.startsWith('Unhandled exception.') ? 'unhandled_exception' : trimmed.startsWith('Process terminated.') ? 'process_terminated' : 'fatal_error';
                const hresult = /^Failed to create CoreCLR, HRESULT: (0x[0-9a-fA-F]{8})$/u.exec(trimmed)?.[1];
                if (hresult !== undefined) {
                    this.fatalHResult = Number.parseInt(hresult, 16) | 0;
                }
            }
        }
        // CoreCLR writes the fixed fatal header and HRESULT message on separate lines.
        // Older runtimes combine them. Never retain arbitrary stderr text in the snapshot.
        const clrFailureMessage = 'Internal CLR error. (0x80131506)';
        const bounded = logPrefix === 'windows-platform-host' && Buffer.byteLength(line, 'utf8') <= (/* inlined export .PLATFORM_HOST_MAX_STDERR_LINE_BYTES */8192);
        const clrFailure = bounded && (trimmed === `Fatal error. ${clrFailureMessage}` || this.awaitingClrFailureMessage && trimmed === clrFailureMessage);
        if (bounded && this.fatalCaptureEnabled && initializationFailure !== null) {
            this.diagnostics.observeClrInitializationFailure(Number.parseInt(initializationFailure[1], 16) | 0, this.unexpectedExitDrain);
        }
        this.awaitingClrFailureMessage = bounded && trimmed === 'Fatal error.';
        if (clrFailure) {
            this.diagnostics.observeClrExecutionEngineFailure();
            if (this.fatalObservedAt !== undefined && this.fatalHResult === undefined) {
                this.fatalHResult = 0x80131506 | 0;
            }
        }
        if (this.suppressFatalOutput) {
            // Fatal text/stacks belong to the private artifact, not generic console/Sentry records.
            return;
        }
        const handshakeReason = /^\[mac-platform-host\] handshake-rejected: (descriptor_kind|contract_version|module_set|module_version|module_availability)$/u.exec(trimmed)?.[1];
        if (handshakeReason === 'descriptor_kind' || handshakeReason === 'contract_version' || handshakeReason === 'module_set' || handshakeReason === 'module_version' || handshakeReason === 'module_availability') {
            this.diagnostics.handshakeRejected(handshakeReason);
            return;
        }
        const phase = /^\[windows-platform-host\] startup-phase: (entry|configuration_loaded|services_built|rpc_running)$/u.exec(trimmed)?.[1];
        if (phase === 'entry' || phase === 'configuration_loaded' || phase === 'services_built' || phase === 'rpc_running') {
            this.diagnostics.managedPhase(phase);
            return;
        }
        const runtime = /^\[windows-platform-host\] startup-runtime: (\d{1,4}\.\d{1,4}\.\d{1,4}(?:\.\d{1,4})?) (x64|arm64|x86|arm|unknown) (\d{1,4}\.\d{1,4}\.\d{1,4}(?:\.\d{1,4})?)$/u.exec(trimmed);
        if (runtime) {
            const architecture = runtime[2];
            if (architecture === 'x64' || architecture === 'arm64' || architecture === 'x86' || architecture === 'arm' || architecture === 'unknown') {
                this.diagnostics.managedRuntime(runtime[1], architecture, runtime[3]);
            }
            return;
        }
        if (bounded) {
            const rpcExit = /^\[windows-platform-host\] rpc-exit: (stdin_eof|cancelled)$/u.exec(trimmed)?.[1];
            if (rpcExit === 'stdin_eof' || rpcExit === 'cancelled') {
                this.diagnostics.managedRpcExit(rpcExit);
                return;
            }
            const outputFailure = /^\[windows-platform-host\] rpc-output-failure: 0x([0-9A-F]{8})$/u.exec(trimmed)?.[1];
            if (outputFailure !== undefined) {
                this.diagnostics.rpcOutputFailed(Number.parseInt(outputFailure, 16));
                return;
            }
        }
        const failure = /^\[windows-platform-host\] startup-failure: (argument|invalid_operation|io|unauthorized|out_of_memory|type_load|file_load|bad_image|other) (0x[0-9A-F]{8})$/u.exec(trimmed);
        if (failure) {
            const kind = failure[1];
            if (kind === 'argument' || kind === 'invalid_operation' || kind === 'io' || kind === 'unauthorized' || kind === 'out_of_memory' || kind === 'type_load' || kind === 'file_load' || kind === 'bad_image' || kind === 'other') {
                this.diagnostics.managedFailure(kind, Number.parseInt(failure[2], 16) | 0, this.unexpectedExitDrain);
            }
            return;
        }
        const managedTrace = /^\[windows-platform-host\] managed-trace: source=(bootstrap_unhandled|appdomain_unhandled|run_handled|unobserved_task) /u.exec(trimmed);
        if (managedTrace && bounded) {
            const source = managedTrace[1];
            if (source !== 'unobserved_task' && this.fatalCaptureEnabled && this.fatalObservedAt === undefined && (!this.diagnostics.getSnapshot().nativeHostTerminationRequested || this.unexpectedExitDrain)) {
                this.fatalObservedAt = performance.now();
                this.fatalWallTime = Date.now();
                this.fatalAfterTerminationRequested = this.diagnostics.getSnapshot().nativeHostTerminationRequested;
                this.fatalPhase = this.launchCapture ? 'startup' : 'runtime';
                this.fatalKind = 'unhandled_exception';
            }
            const message = formatPlatformHostStderrLine(trimmed, logPrefix);
            if (message) {
                this.logger.warn(message);
            }
            return;
        }
        const message = formatPlatformHostStderrLine(line, logPrefix);
        if (!message) {
            return;
        }
        if (this.fatalCaptureEnabled && this.launchCapture) {
            this.unrecognizedStartupStderr = true;
        }
        if (logPrefix === 'linux-platform-host' && this.startupStderrObserver) {
            return;
        }
        this.logger.warn(message);
    }
    constructor(){
        this.buffered = '';
        this.decoder = new external_node_string_decoder_namespaceObject.StringDecoder('utf8');
        this.awaitingClrFailureMessage = false;
        this.fatalCaptureEnabled = false;
        this.launchCapture = true;
        this.tailTruncated = false;
        this.unexpectedExitDrain = false;
        this.fatalTail = Buffer.alloc(0);
        this.suppressFatalOutput = false;
        this.unrecognizedStartupStderr = false;
        this.handleData = (chunk)=>{
            try {
                this.startupStderrObserver?.observe(chunk, this.diagnostics.getSnapshot().nativeHostTerminationRequested);
            } catch  {
            // A platform diagnostic observer cannot interrupt stderr drain.
            }
            this.captureTail(chunk);
            if (chunk.length > 0) {
                this.diagnostics.outputObserved('stderr');
            }
            if (Buffer.isBuffer(chunk)) {
                this.buffered += this.decoder.write(chunk);
            } else {
                this.buffered += chunk;
            }
            while(this.buffered.includes('\n')){
                const newlineIndex = this.buffered.indexOf('\n');
                const line = this.buffered.slice(0, newlineIndex);
                this.buffered = this.buffered.slice(newlineIndex + 1);
                this.flush(line);
            }
            if (Buffer.byteLength(this.buffered, 'utf8') > (/* inlined export .PLATFORM_HOST_MAX_STDERR_LINE_BYTES */8192)) {
                this.flush(`${this.buffered}…`);
                this.buffered = '';
            }
        };
        this.handleEnd = ()=>{
            this.buffered += this.decoder.end();
            this.flush(this.buffered);
            this.buffered = '';
            if (this.fatalCaptureEnabled && this.launchCapture && this.unexpectedExitDrain && this.fatalObservedAt === undefined && this.unrecognizedStartupStderr && this.fatalTail.length > 0) {
                this.fatalObservedAt = performance.now();
                this.fatalWallTime = Date.now();
                this.fatalAfterTerminationRequested = this.diagnostics.getSnapshot().nativeHostTerminationRequested;
                this.fatalPhase = 'startup';
                this.fatalKind = 'unexpected_exit_stderr';
            }
            this.detach();
        };
    }
}
__decorate([
    inject(PlatformHostLogger),
    __metadata("design:type", typeof PlatformHostLogger === "undefined" ? Object : PlatformHostLogger)
], PlatformHostStderr.prototype, "logger", void 0);
__decorate([
    inject(PlatformHostDiagnostics),
    __metadata("design:type", typeof PlatformHostDiagnostics === "undefined" ? Object : PlatformHostDiagnostics)
], PlatformHostStderr.prototype, "diagnostics", void 0);
PlatformHostStderr = __decorate([
    injectable()
], PlatformHostStderr);

;

export { PlatformHostStderr };
