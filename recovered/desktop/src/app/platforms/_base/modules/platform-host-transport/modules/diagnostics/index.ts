import { getPlatformHostRuntimeMessageContext } from './utils';
import { getPlatformHostRuntimeRequestId } from './utils';
import { copyFrameContext } from './utils';
import { getPlatformHostRuntimeErrorClass } from './utils';
import { getOwnDiagnosticValue } from './utils';
import { getPlatformHostExitCode } from './utils';
import { getPlatformHostExitSignal } from './utils';
import { getPlatformHostErrorCode } from './utils';
import { boundedCounter } from './utils';
import { getPlatformHostRuntimeMethod } from './utils';
import { PLATFORM_HOST_SAFE_RPC_ERROR_CODES } from './consts';
import { getPlatformHostNumericVersion } from './utils';
import { PlatformHostConnectionDiagnostics } from './modules/connection/index';
import * as external_node_perf_hooks_ from 'node:perf_hooks';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';








const getConnectionEvent = (source)=>{
    switch(source){
        case undefined:
            return 'transport_error';
        case 'spawn_throw':
            return 'spawn_error';
        case 'stdout_error':
            return 'reader_error';
        case 'stdin_error':
            return 'writer_error';
        case 'stdout_close':
            return 'reader_close';
        case 'stdin_close':
            return 'writer_close';
        default:
            return source;
    }
};
class PlatformHostDiagnostics {
    getConnectionSnapshot() {
        return this.connection.snapshot(this.getPendingConnectionSnapshot());
    }
    observeConnectionEvent(source, error) {
        this.connection.observe(getConnectionEvent(source), error);
    }
    observedChildProcess(pid) {
        this.connection.spawned(pid);
    }
    getPendingConnectionSnapshot() {
        const requests = [
            ...this.pendingRuntimeRequests.values()
        ];
        const oldest = requests.reduce((first, request)=>first === undefined ? request.requestedAt : Math.min(first, request.requestedAt), undefined);
        return {
            count: requests.length,
            overflow: this.pendingRuntimeRequestOverflow,
            methods: [
                ...new Set(requests.map((request)=>request.method))
            ],
            oldestAgeMs: oldest === undefined ? null : Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - oldest)),
            writtenCount: requests.filter((request)=>request.written).length
        };
    }
    getRuntimeFailureSnapshot() {
        return this.runtimeFailure;
    }
    inspectRuntimeMessage(message) {
        const context = getPlatformHostRuntimeMessageContext(message);
        const id = getPlatformHostRuntimeRequestId(message);
        const method = id === undefined ? undefined : this.pendingRuntimeRequests.get(id)?.method;
        if (context.shape === 'response' && method !== undefined) {
            return {
                ...context,
                method
            };
        }
        return context;
    }
    recordRuntimeReadFailure(stage, error, frame, message, jsonParse) {
        // Each owner serves one Host connection. A fatal read ends it; retain the first cause
        // instead of replacing it with close/exit cleanup failures. A new launch creates a new owner.
        if (this.runtimeFailure) {
            return;
        }
        this.runtimeFailure = Object.freeze({
            ...copyFrameContext(frame),
            stage,
            errorType: getPlatformHostRuntimeErrorClass(error),
            ...stage === 'json_parse' && jsonParse !== undefined ? {
                reason: jsonParse.reason,
                ...jsonParse.position === undefined ? {} : {
                    position: jsonParse.position
                },
                structure: Object.freeze({
                    ...jsonParse.structure
                })
            } : {},
            shape: message.shape,
            ...message.method === undefined ? {} : {
                method: message.method
            },
            ...this.lastRuntimeMethod === undefined ? {} : {
                lastMethod: this.lastRuntimeMethod
            },
            pendingCount: this.pendingRuntimeRequests.size,
            pendingMethods: Object.freeze([
                ...new Set([
                    ...this.pendingRuntimeRequests.values()
                ].map((request)=>request.method))
            ]),
            pendingOverflow: this.pendingRuntimeRequestOverflow,
            observerFailures: this.observerFailures,
            ...this.firstObserver === undefined ? {} : {
                firstObserver: this.firstObserver
            }
        });
    }
    recordRuntimeObserverFailure(operation, error, frame) {
        this.observerFailures = Math.min(255, this.observerFailures + 1);
        this.firstObserver ??= Object.freeze({
            ...copyFrameContext(frame),
            stage: 'observer',
            operation,
            errorType: getPlatformHostRuntimeErrorClass(error)
        });
    }
    getSnapshot() {
        const snapshot = {
            ...this.lifecycle,
            nativeHostSpawnState: this.spawnState,
            ...this.spawnErrno === undefined ? {} : {
                nativeHostSpawnErrno: this.spawnErrno
            },
            ...this.spawnSyscall === undefined ? {} : {
                nativeHostSpawnSyscall: this.spawnSyscall
            },
            nativeHostConnectionState: this.retainedConnectionState ?? this.connectionState,
            nativeHostFailureKind: this.failureKind,
            nativeHostTerminationRequested: this.terminationRequested,
            nativeHostStdoutObserved: this.stdoutObserved,
            nativeHostStderrObserved: this.stderrObserved,
            nativeHostHandshakeState: this.handshakeState,
            ...this.handshakeFailureReason === undefined ? {} : {
                nativeHostHandshakeFailureReason: this.handshakeFailureReason
            },
            ...this.handshakeErrorCode === undefined ? {} : {
                nativeHostHandshakeErrorCode: this.handshakeErrorCode
            },
            ...this.responseContractVersion === undefined ? {} : {
                nativeHostResponseContractVersion: this.responseContractVersion
            },
            ...this.managedRuntimeVersion === undefined ? {} : {
                nativeHostManagedRuntimeVersion: this.managedRuntimeVersion
            },
            ...this.managedProcessArchitecture === undefined ? {} : {
                nativeHostManagedProcessArchitecture: this.managedProcessArchitecture
            },
            ...this.contractVersion === undefined ? {} : {
                nativeHostContractVersion: this.contractVersion
            },
            ...this.managedFailureKind === undefined ? {} : {
                nativeHostManagedFailureKind: this.managedFailureKind
            },
            ...this.managedFailureHResult === undefined ? {} : {
                nativeHostManagedFailureHResult: this.managedFailureHResult
            },
            ...this.managedFailureAfterTermination === undefined ? {} : {
                nativeHostManagedFailureAfterTermination: this.managedFailureAfterTermination
            },
            ...this.stderrFailureKind === undefined ? {} : {
                nativeHostStderrFailureKind: this.stderrFailureKind,
                nativeHostStderrFailureHResult: this.stderrFailureHResult
            },
            ...this.managedExit,
            ...this.outputFailure,
            ...this.startupOperation === undefined ? {} : {
                nativeHostLastRequestOperation: this.startupOperation
            },
            ...this.managedStartupPhase === undefined ? {} : {
                nativeHostManagedStartupPhase: this.managedStartupPhase
            },
            ...this.errorCode === undefined ? {} : {
                nativeHostErrorCode: this.errorCode
            },
            ...this.exitCode === undefined ? {} : {
                nativeHostExitCode: this.exitCode,
                nativeHostExitCodeHex: `0x${(this.exitCode >>> 0).toString(16).padStart(8, '0').toUpperCase()}`
            },
            ...this.exitSignal === undefined ? {} : {
                nativeHostExitSignal: this.exitSignal
            },
            ...this.exitAfterTerminationRequested === undefined ? {} : {
                nativeHostExitAfterTerminationRequested: this.exitAfterTerminationRequested
            }
        };
        return snapshot;
    }
    starting() {
        this.startedAt ??= external_node_perf_hooks_.performance.now();
        this.connection.observe('starting');
        this.spawnState = 'starting';
    }
    spawned() {
        this.connection.observe('spawned');
        this.spawnState = 'spawned';
    }
    listening() {
        this.connection.observe('listening');
        this.connectionState = 'listening';
    }
    closed() {
        this.connectionState = 'closed';
    }
    processError(error, source = 'process_error') {
        this.connection.observe(this.spawnState === 'starting' ? 'spawn_error' : 'process_error', error);
        if (this.spawnState === 'starting') {
            const errno = getOwnDiagnosticValue(error, 'errno');
            const syscall = getOwnDiagnosticValue(error, 'syscall');
            if (typeof errno === 'number' && Number.isInteger(errno) && errno >= -2147483648 && errno <= 2147483647) {
                this.spawnErrno = errno;
            }
            if (typeof syscall === 'string' && syscall.length <= 8192 && /^spawn(?: |$)/u.test(syscall)) {
                this.spawnSyscall = 'spawn';
            }
            this.spawnState = 'failed';
            this.failed('spawn_error', error, source);
            return;
        }
        this.failed('process_error', error, source);
    }
    exited(code, signal, source = 'event') {
        if (this.exitAfterTerminationRequested !== undefined) {
            return;
        }
        const exitCode = getPlatformHostExitCode(code);
        const exitSignal = getPlatformHostExitSignal(signal);
        if (exitCode === undefined && exitSignal === undefined) {
            return;
        }
        this.connection.observe('process_exit');
        this.exitCode = exitCode;
        this.exitSignal = exitSignal;
        this.exitAfterTerminationRequested = this.terminationRequested;
        const observation = this.nextLifecycleObservation();
        this.lifecycle = {
            ...this.lifecycle,
            nativeHostExitElapsedMs: observation.elapsedMs,
            nativeHostExitSequence: observation.sequence,
            nativeHostExitObservationSource: source
        };
        this.failed('process_exit', undefined, 'process_exit');
    }
    failed(kind, error, source) {
        if (this.failureKind !== 'none' || this.terminationRequested) {
            return;
        }
        this.failureKind = kind;
        const observation = this.nextLifecycleObservation();
        this.lifecycle = {
            ...this.lifecycle,
            ...source === undefined ? {} : {
                nativeHostFailureSource: source
            },
            nativeHostFailureElapsedMs: observation.elapsedMs,
            nativeHostFailureSequence: observation.sequence,
            nativeHostPendingRequestCountAtFailure: this.pendingRuntimeRequests.size,
            nativeHostPendingRequestMethodsAtFailure: Object.freeze([
                ...new Set([
                    ...this.pendingRuntimeRequests.values()
                ].map((request)=>request.method))
            ])
        };
        const cause = source ?? (kind === 'none' ? 'transport_error' : kind);
        this.connection.failed(getConnectionEvent(cause), this.getPendingConnectionSnapshot());
        this.handshakeRequestId = undefined;
        this.retainedConnectionState ??= this.connectionState;
        if (error !== undefined) {
            this.errorCode = getPlatformHostErrorCode(error);
        }
    }
    requestTermination() {
        if (!this.terminationRequested) {
            const observation = this.nextLifecycleObservation();
            this.lifecycle = {
                ...this.lifecycle,
                nativeHostTerminationElapsedMs: observation.elapsedMs,
                nativeHostTerminationSequence: observation.sequence
            };
            this.connection.observe('termination_requested');
        }
        this.retainedConnectionState ??= this.connectionState;
        this.terminationRequested = true;
        this.handshakeRequestId = undefined;
    }
    closeObserved(source, kind = 'rpc') {
        if (this.lifecycle.nativeHostFirstCloseSource !== undefined) {
            return;
        }
        const observation = this.nextLifecycleObservation();
        this.lifecycle = {
            ...this.lifecycle,
            nativeHostFirstCloseSource: source,
            nativeHostFirstCloseKind: kind,
            nativeHostFirstCloseElapsedMs: observation.elapsedMs,
            nativeHostFirstCloseSequence: observation.sequence,
            nativeHostFirstCloseAfterTerminationRequested: this.terminationRequested
        };
    }
    nextLifecycleObservation() {
        this.lifecycleSequence = Math.min(255, this.lifecycleSequence + 1);
        return {
            elapsedMs: boundedCounter(external_node_perf_hooks_.performance.now() - (this.startedAt ?? external_node_perf_hooks_.performance.now()), 86400000),
            sequence: this.lifecycleSequence
        };
    }
    requested(message) {
        if (this.failureKind !== 'none' || this.terminationRequested) {
            return;
        }
        const method = getOwnDiagnosticValue(message, 'method');
        const id = getPlatformHostRuntimeRequestId(message);
        this.connection.request(typeof method === 'string' && id !== undefined ? getPlatformHostRuntimeMethod(method) : undefined);
        if (typeof method === 'string' && id !== undefined) {
            const requestMethod = getPlatformHostRuntimeMethod(method);
            if (!this.pendingRuntimeRequests.has(id) && this.pendingRuntimeRequests.size >= (/* inlined export .MAXIMUM_PENDING_RUNTIME_REQUESTS */64)) {
                const oldest = this.pendingRuntimeRequests.keys().next().value;
                if (oldest !== undefined) {
                    this.pendingRuntimeRequests.delete(oldest);
                }
                this.pendingRuntimeRequestOverflow = true;
            }
            this.pendingRuntimeRequests.set(id, {
                method: requestMethod,
                requestedAt: external_node_perf_hooks_.performance.now(),
                written: false
            });
            this.lastRuntimeMethod = requestMethod;
        }
        if (method === 'platform.initialize') {
            this.startupOperation = 'platform_initialize';
            if (this.handshakeState === 'not_started') {
                const id = getOwnDiagnosticValue(message, 'id');
                if (typeof id === 'number' && Number.isSafeInteger(id) || typeof id === 'string' && id.length <= 128) {
                    this.handshakeRequestId = id;
                    this.handshakeState = 'request_attempted';
                }
            }
        } else if (method === 'system.getSystemInfo') {
            this.startupOperation = 'system_get_info';
        } else if (method === 'system.getDeviceInfo') {
            this.startupOperation = 'device_get_info';
        }
    }
    managedPhase(phase) {
        if (this.terminationRequested) {
            return;
        }
        this.managedStartupPhase = phase;
    }
    managedRpcExit(reason) {
        if (this.managedExit.nativeHostManagedExitReason === undefined) {
            this.managedExit = {
                nativeHostManagedExitReason: reason,
                nativeHostManagedExitAfterTermination: this.terminationRequested
            };
        }
    }
    rpcOutputFailed(hresult) {
        if (this.outputFailure.nativeHostRpcOutputFailureHResult === undefined) {
            this.outputFailure = {
                nativeHostRpcOutputFailureHResult: hresult,
                nativeHostRpcOutputFailureAfterTermination: this.terminationRequested
            };
        }
    }
    handshakeRejected(reason) {
        if (this.terminationRequested || this.handshakeFailureReason !== undefined) {
            return;
        }
        this.handshakeFailureReason = reason;
    }
    outputObserved(stream) {
        if (this.terminationRequested) {
            return;
        }
        this.connection.output(stream);
        if (stream === 'stdout') {
            this.stdoutObserved = true;
        } else {
            this.stderrObserved = true;
        }
    }
    written(message) {
        this.connection.written();
        const id = getPlatformHostRuntimeRequestId(message);
        const request = id === undefined ? undefined : this.pendingRuntimeRequests.get(id);
        if (request && typeof getOwnDiagnosticValue(message, 'method') === 'string') {
            request.written = true;
        }
        if (this.handshakeState === 'request_attempted' && this.handshakeRequestId !== undefined && getOwnDiagnosticValue(message, 'id') === this.handshakeRequestId) {
            this.handshakeState = 'request_written';
        }
    }
    received(message) {
        this.connection.received();
        if (getPlatformHostRuntimeMessageContext(message).shape === 'response') {
            const id = getPlatformHostRuntimeRequestId(message);
            if (id !== undefined) {
                this.pendingRuntimeRequests.delete(id);
            }
        }
        if (this.handshakeRequestId === undefined || getOwnDiagnosticValue(message, 'id') !== this.handshakeRequestId || getOwnDiagnosticValue(message, 'method') !== undefined) {
            return;
        }
        const error = getOwnDiagnosticValue(message, 'error');
        const result = getOwnDiagnosticValue(message, 'result');
        if (typeof error === 'object' && error !== null) {
            this.handshakeState = 'response_error';
            const code = getOwnDiagnosticValue(error, 'code');
            if (typeof code === 'number' && PLATFORM_HOST_SAFE_RPC_ERROR_CODES.has(code)) {
                this.handshakeErrorCode = code;
            }
        } else if (result !== undefined) {
            this.handshakeState = 'response_received';
            this.responseContractVersion = getPlatformHostNumericVersion(getOwnDiagnosticValue(result, 'contractVersion'));
        } else {
            return;
        }
        this.handshakeRequestId = undefined;
    }
    managedRuntime(version, architecture, contractVersion) {
        if (this.terminationRequested || this.managedRuntimeVersion !== undefined) {
            return;
        }
        this.managedRuntimeVersion = getPlatformHostNumericVersion(version);
        this.managedProcessArchitecture = architecture;
        this.contractVersion = getPlatformHostNumericVersion(contractVersion);
    }
    managedFailure(kind, hresult, unexpectedExitDrain = false) {
        if (this.terminationRequested && !unexpectedExitDrain || this.managedFailureKind !== undefined) {
            return;
        }
        this.managedFailureKind = kind;
        this.managedFailureHResult = hresult;
        this.managedFailureAfterTermination = this.terminationRequested;
    }
    observeClrExecutionEngineFailure() {
        if (this.terminationRequested || this.stderrFailureKind !== undefined) {
            return;
        }
        this.stderrFailureKind = 'clr_execution_engine';
        this.stderrFailureHResult = 0x80131506 | 0;
    }
    observeClrInitializationFailure(hresult, unexpectedExitDrain = false) {
        if (this.terminationRequested && !unexpectedExitDrain || this.stderrFailureKind !== undefined || !Number.isInteger(hresult) || hresult < -2147483648 || hresult >= 0) {
            return;
        }
        this.stderrFailureKind = 'clr_initialization';
        this.stderrFailureHResult = hresult;
    }
    constructor(){
        this.lifecycleSequence = 0;
        this.lifecycle = {};
        this.spawnState = 'not_started';
        this.connectionState = 'not_started';
        this.failureKind = 'none';
        this.terminationRequested = false;
        this.managedExit = {};
        this.outputFailure = {};
        this.stdoutObserved = false;
        this.stderrObserved = false;
        this.handshakeState = 'not_started';
        this.pendingRuntimeRequests = new Map();
        this.connection = new PlatformHostConnectionDiagnostics();
        this.pendingRuntimeRequestOverflow = false;
        this.observerFailures = 0;
    }
}
PlatformHostDiagnostics = __decorate([
    injectable()
], PlatformHostDiagnostics);

;

export { getConnectionEvent, PlatformHostDiagnostics };
