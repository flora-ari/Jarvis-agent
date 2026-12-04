import { utils_assertNonEmpty } from './utils';
import { node_main } from '../../index';
import { PlatformHostDiagnostics } from './modules/diagnostics/index';
import { PlatformHostSpawnProbe } from './modules/spawn-probe/index';
import { getOwnDiagnosticValue } from './modules/diagnostics/utils';
import { getPlatformHostFailurePayload } from './utils';
import { asError } from './utils';
import { PlatformHostLogger } from './modules/logger/index';
import { PlatformHostProcess } from './modules/process/index';
import { NdjsonMessageReader } from './modules/reader/index';
import { PlatformHostStderr } from './modules/stderr/index';
import { NdjsonMessageWriter } from './modules/writer/index';
import * as external_node_timers_promises_namespaceObject from 'node:timers/promises';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';

















class PlatformHostTransport {
    /** Optional platform-owned capture of a still-live Host before failed startup cleanup. */ setStartupStdoutCapture(capture) {
        this.startupStdoutCapture = capture;
    }
    /** Allows a crash-monitor launcher or direct Host dump helper to exit cleanly before SIGTERM. */ setUnexpectedStdoutCloseGraceMs(graceMs) {
        this.unexpectedStdoutCloseGraceMs = graceMs !== undefined && graceMs > 0 ? graceMs : undefined;
    }
    /** Private platform-owned capture state, never raw artifact contents. */ setEvidenceReader(read) {
        this.evidenceReader = read;
    }
    /** A debugger launcher owns the transport child; diagnostics must identify its actual Host. */ setNativeProcessIdReader(read) {
        this.nativeProcessIdReader = read;
    }
    reportEvidence() {
        try {
            const evidence = this.evidenceReader?.();
            const serialized = JSON.stringify(evidence);
            if (serialized === this.lastEvidence) {
                return;
            }
            this.lastEvidence = serialized;
            this.logger.reportEvidence(this.getFailurePayload(evidence));
        } catch  {
        // Artifact delivery is independent from Native cleanup and cannot create another failure.
        }
    }
    /** Runs after process exit and stdio drain; observers never own transport shutdown. */ observeExit(listener) {
        this.exitListeners.add(listener);
    }
    get processId() {
        const pid = this.child?.pid;
        if (this.disposed || this.stopped || this.hasChildExited() || !pid) {
            throw new Error('The platform host process is unavailable.');
        }
        return pid;
    }
    get nativeProcessIdForDiagnostics() {
        const childPid = this.processId;
        const pid = this.nativeProcessIdReader ? this.nativeProcessIdReader() : childPid;
        if (pid === undefined || !Number.isSafeInteger(pid) || pid <= 0 || pid > 0xffffffff || this.processId !== childPid) {
            throw new Error('The native host process identity is unavailable.');
        }
        return pid;
    }
    get connection() {
        if (!this.connectionValue) {
            throw new Error('The platform host transport has not started.');
        }
        return this.connectionValue;
    }
    getStartupDiagnostics() {
        this.captureChildExit();
        return {
            ...this.diagnostics.getSnapshot(),
            ...this.spawnProbe.getSnapshot(),
            ...this.stderr.getRuntimeDiagnostics(),
            ...this.spawnFallbackProbe ? {
                nativeHostMonitorSpawnFallback: {
                    ...this.spawnFallbackMetadata ?? {
                        code: 'UNKNOWN',
                        errno: -1,
                        syscall: 'spawn'
                    },
                    probe: this.spawnFallbackProbe.getSnapshot()
                }
            } : {}
        };
    }
    async waitForSpawnDiagnostics() {
        await Promise.all([
            this.spawnProbe.wait(),
            this.spawnFallbackEvidence
        ]);
    }
    getFatalStderr() {
        return this.stderr.getFatalStderr();
    }
    completeLaunchDiagnostics() {
        this.startupStdoutCapture = undefined;
        this.stderr.completeLaunchCapture();
    }
    async waitForStartupStdoutCapture() {
        await this.pendingStdoutCapture;
    }
    /** Includes trailing stderr and the final crash-artifact observer notification. */ async waitForClose() {
        await this.childClosePromise;
    }
    async waitForLaunchFatalExit() {
        const remaining = this.stderr.getFatalCaptureRemainingMs();
        if (remaining <= 0 || this.hasChildExited()) {
            return;
        }
        // Only an already-observed launch fatal gets this grace period, never a healthy Host.
        await Promise.race([
            this.childExitPromise,
            (0,external_node_timers_promises_namespaceObject.setTimeout)(remaining, undefined, {
                ref: false
            })
        ]);
    }
    start({ binaryPath, environment, logPrefix, startupStderrObserver, onSpawnFailure }) {
        if (this.connectionValue) {
            return;
        }
        let resolvedBinaryPath = utils_assertNonEmpty(binaryPath, 'binaryPath');
        const resolvedLogPrefix = utils_assertNonEmpty(logPrefix, 'logPrefix');
        this.diagnostics.starting();
        let child;
        try {
            try {
                child = this.process.spawn({
                    binaryPath: resolvedBinaryPath,
                    environment
                });
            } catch (error) {
                const fallback = onSpawnFailure?.(error);
                if (!fallback) {
                    throw error;
                }
                // Keep the optional launcher's refusal separate from the actual Host's first failure.
                // Only this first spawn can select a fallback; the second attempt is never retried.
                this.spawnFallbackEvidence = this.reportSpawnFallback(resolvedBinaryPath, error, resolvedLogPrefix);
                resolvedBinaryPath = utils_assertNonEmpty(fallback.binaryPath, 'fallback.binaryPath');
                child = this.process.spawn({
                    ...fallback,
                    binaryPath: resolvedBinaryPath
                });
            }
        } catch (error) {
            this.diagnostics.processError(error, 'spawn_throw');
            this.spawnProbe.start(resolvedBinaryPath, error, resolvedLogPrefix);
            throw error;
        }
        child.once('spawn', ()=>{
            this.diagnostics.observedChildProcess(child.pid);
            this.diagnostics.spawned();
        });
        // Observe the actual pipe boundary even when RPC disposal removes its own listeners.
        child.stdout.once('end', ()=>{
            this.diagnostics.closeObserved('stdout', 'end');
        });
        child.stdout.once('close', ()=>{
            this.diagnostics.closeObserved('stdout', 'close');
        });
        child.stdin.once('close', ()=>{
            this.diagnostics.closeObserved('stdin', 'close');
        });
        this.reader.connect(child.stdout);
        this.stderr.connect(child.stderr, resolvedLogPrefix, startupStderrObserver);
        this.writer.connect(child.stdin);
        const connection = (0,node_main.createMessageConnection)(this.reader, this.writer);
        this.childExitPromise = new Promise((resolve)=>{
            this.resolveChildExit = resolve;
        });
        let resolveChildClose;
        this.childClosePromise = new Promise((resolve)=>{
            resolveChildClose = resolve;
        });
        this.child = child;
        this.diagnostics.observedChildProcess(child.pid);
        this.connectionValue = connection;
        this.logPrefix = resolvedLogPrefix;
        this.reader.onError((error)=>{
            this.fail(error, 'stdout_error');
        });
        this.writer.onError(([error])=>{
            this.fail(error, 'stdin_error');
        });
        this.reader.onClose(()=>{
            this.handleTransportClose('stdout');
        });
        this.writer.onClose(()=>{
            this.handleTransportClose('stdin');
        });
        child.once('error', (error)=>{
            const spawning = this.diagnostics.getSnapshot().nativeHostSpawnState === 'starting';
            this.diagnostics.processError(error);
            if (spawning) {
                this.spawnProbe.start(resolvedBinaryPath, error, resolvedLogPrefix);
            }
            this.fail(error, 'process_error');
            this.resolveChildExit?.();
            if (child.pid === undefined) {
                this.notifyExit();
                resolveChildClose();
            }
        });
        child.once('exit', (code, signal)=>{
            this.beginUnexpectedExitDrain();
            this.diagnostics.exited(code, signal);
            this.reportFailure();
            this.clearGracefulShutdown();
            this.clearMonitorExitGrace();
            this.clearForceKill();
            this.disposeConnection();
            this.resolveChildExit?.();
        });
        child.once('close', ()=>{
            this.observeLifecycle('process_close');
            this.notifyExit();
            this.reportExited();
            resolveChildClose();
        });
        connection.listen();
        this.diagnostics.listening();
    }
    async reportSpawnFallback(binaryPath, error, logPrefix) {
        try {
            const diagnostics = new PlatformHostDiagnostics();
            const probe = new PlatformHostSpawnProbe();
            const code = getOwnDiagnosticValue(error, 'code');
            const errno = getOwnDiagnosticValue(error, 'errno');
            this.spawnFallbackProbe = probe;
            this.spawnFallbackMetadata = {
                code: typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,31}$/u.test(code) ? code : 'UNKNOWN',
                errno: typeof errno === 'number' && Number.isInteger(errno) && errno >= -2147483648 && errno <= 2147483647 ? errno : -1,
                syscall: 'spawn'
            };
            diagnostics.starting();
            diagnostics.processError(error, 'spawn_throw');
            probe.start(binaryPath, error, logPrefix);
            await probe.wait();
            this.logger.reportSpawnFallback(getPlatformHostFailurePayload({
                ...diagnostics.getSnapshot(),
                ...probe.getSnapshot()
            }));
        } catch  {
        // Optional launcher diagnostics cannot interfere with the direct Host's startup.
        }
    }
    /** Synchronously marks expected OS session shutdown so tearing down pipes never logs a false IPC error. */ prepareForShutdown() {
        if (this.stopped) {
            return;
        }
        this.observeLifecycle('owner_stop');
        this.captureChildExit();
        this.diagnostics.requestTermination();
        this.stopped = true;
        this.clearMonitorExitGrace();
        if (!this.pendingStdoutCapture) {
            this.child?.stdin.end();
        }
    }
    stop() {
        if (this.stopPromise) {
            return this.stopPromise;
        }
        const capture = this.pendingStdoutCapture;
        if (capture) {
            this.stopPromise = this.stopAfterCapture(capture);
            return this.stopPromise;
        }
        this.stopPromise = this.stopNow();
        return this.stopPromise;
    }
    async stopAfterCapture(capture) {
        await capture;
        await this.stopNow();
    }
    stopNow() {
        if (!this.stopped) {
            this.observeLifecycle('owner_stop');
        }
        this.captureChildExit();
        this.diagnostics.requestTermination();
        this.stopped = true;
        this.clearMonitorExitGrace();
        try {
            this.connectionValue?.end();
        } finally{
            this.disposeConnection();
            this.child?.stdin.end();
            this.scheduleTermination();
        }
        return this.waitForChildExit();
    }
    clearGracefulShutdown() {
        if (!this.gracefulShutdownTimer) {
            return;
        }
        clearTimeout(this.gracefulShutdownTimer);
        this.gracefulShutdownTimer = undefined;
    }
    clearMonitorExitGrace() {
        if (!this.monitorExitGraceTimer) {
            return;
        }
        clearTimeout(this.monitorExitGraceTimer);
        this.monitorExitGraceTimer = undefined;
    }
    notifyExit() {
        for (const listener of this.exitListeners){
            try {
                listener();
            } catch  {
            // Optional diagnostics cannot interfere with the original process exit.
            }
        }
        this.exitListeners.clear();
    }
    captureChildExit() {
        this.diagnostics.exited(this.child?.exitCode, this.child?.signalCode, 'process_state');
    }
    clearForceKill() {
        if (!this.forceKillTimer) {
            return;
        }
        clearTimeout(this.forceKillTimer);
        this.forceKillTimer = undefined;
    }
    disposeConnection() {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        this.observeLifecycle('rpc_dispose');
        this.diagnostics.closed();
        this.connectionValue?.dispose();
    }
    fail(error, source) {
        this.observeLifecycle(source, error);
        this.captureChildExit();
        this.diagnostics.failed('transport_error', error, source);
        this.reportFailure();
        this.beginUnexpectedExitDrain();
        if (error) {
            try {
                this.logger.warn(`[${this.logPrefix}] ${asError(error).message}`);
            } catch  {
            // Console capture cannot prevent the failed Host from being cleaned up.
            }
        }
        this.disposeConnection();
        this.child?.stdin.end();
        if (source === 'stdin_error' && this.monitorExitGraceTimer) {
            return;
        }
        this.terminateChild();
    }
    handleTransportClose(source) {
        this.observeLifecycle(source === 'stdout' ? 'reader_close' : 'writer_close');
        this.diagnostics.closeObserved(source);
        this.captureChildExit();
        this.diagnostics.failed('transport_closed', undefined, `${source}_close`);
        this.beginUnexpectedExitDrain();
        if (source === 'stdout' && !this.stopped && !this.hasChildExited() && !this.diagnostics.getSnapshot().nativeHostTerminationRequested) {
            const capture = this.startupStdoutCapture;
            this.startupStdoutCapture = undefined;
            if (capture) {
                this.pendingStdoutCapture = this.captureBeforeTermination(capture);
            }
        }
        this.reportFailure();
        this.disposeConnection();
        if (this.stopped) {
            this.scheduleTermination();
            return;
        }
        if (this.monitorExitGraceTimer) {
            return;
        }
        if (source === 'stdout' && !this.pendingStdoutCapture && !this.hasChildExited() && this.unexpectedStdoutCloseGraceMs !== undefined) {
            this.child?.stdin.end();
            this.scheduleMonitorExitGrace(this.unexpectedStdoutCloseGraceMs);
            return;
        }
        this.terminateChild();
    }
    async captureBeforeTermination(capture) {
        // Let the caller install the pending guard before running an optional callback.
        await Promise.resolve();
        try {
            await capture();
        } catch  {
        // Diagnostic failures must leave the original startup error and cleanup intact.
        } finally{
            this.pendingStdoutCapture = undefined;
            if (!this.stopPromise) {
                // Let the monitor report the Host's actual exit if it can shut down on stdin EOF.
                this.stop();
            }
        }
    }
    reportFailure() {
        if (this.stopped) {
            return;
        }
        try {
            this.logger.reportFailure(this.getFailurePayload());
        } catch  {
        // Optional reporting cannot replace the first failure or prevent Native cleanup.
        }
    }
    beginUnexpectedExitDrain() {
        if (!this.stopped) {
            this.stderr.beginUnexpectedExitDrain();
        }
    }
    reportExited() {
        try {
            this.captureChildExit();
            this.logger.reportExited(this.getFailurePayload());
        } catch  {
        // Optional final diagnostics cannot delay close observers or shutdown.
        }
    }
    getFailurePayload(evidence) {
        let captured = evidence;
        let connection;
        try {
            connection = this.diagnostics.getConnectionSnapshot();
        } catch  {
            // Keep the original Host/reader evidence even when supplemental observation fails.
            connection = {
                connection_schema: 1,
                connection_snapshot_phase: 'unavailable'
            };
        }
        if (captured === undefined) {
            try {
                captured = this.evidenceReader?.();
            } catch  {
            // A failed capture observer must not hide the transport failure.
            }
        }
        return getPlatformHostFailurePayload({
            ...this.diagnostics.getSnapshot(),
            ...this.stderr.getRuntimeDiagnostics(),
            ...captured
        }, this.diagnostics.getRuntimeFailureSnapshot(), connection);
    }
    observeLifecycle(source, error) {
        try {
            this.diagnostics.observeConnectionEvent(source, error);
        } catch  {
        // Optional observations cannot change process or pipe handling.
        }
    }
    hasChildExited() {
        const child = this.child;
        if (!child) {
            return true;
        }
        if (child.exitCode !== null && child.exitCode !== undefined) {
            return true;
        }
        return child.signalCode !== null && child.signalCode !== undefined;
    }
    terminateChild() {
        this.clearGracefulShutdown();
        this.clearMonitorExitGrace();
        const child = this.child;
        if (!child || this.pendingStdoutCapture || this.hasChildExited()) {
            return;
        }
        this.diagnostics.requestTermination();
        this.observeLifecycle('sigterm_attempted');
        child.kill('SIGTERM');
        if (this.forceKillTimer) {
            return;
        }
        this.forceKillTimer = setTimeout(()=>{
            this.forceKillTimer = undefined;
            if (!this.hasChildExited()) {
                this.observeLifecycle('sigkill_attempted');
                child.kill('SIGKILL');
            }
        }, (/* inlined export .PLATFORM_HOST_FORCE_KILL_DELAY_MS */1000));
        this.forceKillTimer.unref();
    }
    scheduleTermination() {
        if (this.hasChildExited() || this.gracefulShutdownTimer) {
            return;
        }
        this.gracefulShutdownTimer = setTimeout(()=>{
            this.gracefulShutdownTimer = undefined;
            this.terminateChild();
        }, (/* inlined export .PLATFORM_HOST_GRACEFUL_SHUTDOWN_DELAY_MS */6000));
        this.gracefulShutdownTimer.unref();
    }
    scheduleMonitorExitGrace(delayMs) {
        if (this.hasChildExited() || this.monitorExitGraceTimer) {
            return;
        }
        this.monitorExitGraceTimer = setTimeout(()=>{
            this.monitorExitGraceTimer = undefined;
            this.terminateChild();
        }, delayMs);
        this.monitorExitGraceTimer.unref();
    }
    async waitForChildExit() {
        await Promise.race([
            this.childExitPromise,
            (0,external_node_timers_promises_namespaceObject.setTimeout)((/* inlined export .PLATFORM_HOST_EXIT_WAIT_DELAY_MS */8000), undefined, {
                ref: false
            })
        ]);
    }
    constructor(){
        this.childExitPromise = Promise.resolve();
        this.childClosePromise = Promise.resolve();
        this.disposed = false;
        this.logPrefix = 'platform-host';
        this.stopped = false;
        this.exitListeners = new Set();
    }
}
__decorate([
    inject(PlatformHostDiagnostics),
    __metadata("design:type", typeof PlatformHostDiagnostics === "undefined" ? Object : PlatformHostDiagnostics)
], PlatformHostTransport.prototype, "diagnostics", void 0);
__decorate([
    inject(PlatformHostLogger),
    __metadata("design:type", typeof PlatformHostLogger === "undefined" ? Object : PlatformHostLogger)
], PlatformHostTransport.prototype, "logger", void 0);
__decorate([
    inject(PlatformHostProcess),
    __metadata("design:type", typeof PlatformHostProcess === "undefined" ? Object : PlatformHostProcess)
], PlatformHostTransport.prototype, "process", void 0);
__decorate([
    inject(NdjsonMessageReader),
    __metadata("design:type", typeof NdjsonMessageReader === "undefined" ? Object : NdjsonMessageReader)
], PlatformHostTransport.prototype, "reader", void 0);
__decorate([
    inject(PlatformHostStderr),
    __metadata("design:type", typeof PlatformHostStderr === "undefined" ? Object : PlatformHostStderr)
], PlatformHostTransport.prototype, "stderr", void 0);
__decorate([
    inject(NdjsonMessageWriter),
    __metadata("design:type", typeof NdjsonMessageWriter === "undefined" ? Object : NdjsonMessageWriter)
], PlatformHostTransport.prototype, "writer", void 0);
__decorate([
    inject(PlatformHostSpawnProbe),
    __metadata("design:type", typeof PlatformHostSpawnProbe === "undefined" ? Object : PlatformHostSpawnProbe)
], PlatformHostTransport.prototype, "spawnProbe", void 0);
PlatformHostTransport = __decorate([
    injectable()
], PlatformHostTransport);

;

export { PlatformHostTransport };
