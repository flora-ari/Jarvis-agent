import { sampleWebRuntimeMemory } from './memory-sample';
import { parseDesktopWebRuntimeResourceDiagnostic } from '../resource-diagnostics/index';
import { mergeDesktopWebRuntimeHealthObservation } from '../health-error/utils';
import { preferDesktopWebRuntimeHealthError } from '../health-error/utils';
import { projectDesktopWebRuntimeStartupError } from '../startup-error/utils';
import { DesktopWebRuntimeParentProcessSampler } from './parent-process-sample';
import { readDesktopWebRuntimeErrorCode } from './utils';
import { sampleWebRuntimeStartup } from './startup-sample';
import { takeDesktopWebRuntimeTextPrefix } from '../../utils';
import { parseDesktopWebRuntimeDiagnosticMessage } from './utils';
import { WEB_RUNTIME_SERVICE_NAME } from './consts';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_string_decoder_namespaceObject from 'node:string_decoder';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';















class DesktopWebRuntimeDiagnostics {
    async collectMemory(request) {
        const active = [
            ...this.installations.values()
        ].filter((installation)=>!installation.stopped);
        if (active.length === 0) {
            return [
                {
                    role: 'web_runtime',
                    source: 'utility_process',
                    sampledAt: Date.now(),
                    status: 'unavailable'
                }
            ];
        }
        return await Promise.all(active.map(({ child, nonce })=>sampleWebRuntimeMemory(child, nonce, request)));
    }
    beginStartup() {
        this.startup = this.createStartupSnapshot();
        this.startupAtFailure = undefined;
        this.childPhaseStartedAt = undefined;
        this.moduleObservedAt = undefined;
        this.failureObservedAt = undefined;
        this.healthPush = undefined;
        this.healthPushAllowed = false;
        this.healthPushMessages = 0;
        this.enterStartupStage('resources');
    }
    enterStartupStage(stage) {
        this.startup.stage = stage;
        if (stage !== 'resources') {
            delete this.startup.resource;
        }
        this.stageStartedAt = performance.now();
    }
    enterResource(resource) {
        this.startup.resource = resource;
    }
    recordHealthResponse(status) {
        this.startup.httpStatus = status;
    }
    hasStartupProgress() {
        return this.startup.processState !== 'exited' && (this.startup.childPhase !== undefined || this.startup.moduleLoad !== undefined);
    }
    recordResourceDiagnostic(evidence) {
        if (this.startupAtFailure) {
            return;
        }
        try {
            const parsed = parseDesktopWebRuntimeResourceDiagnostic(evidence);
            if (parsed) {
                this.startup.resourceDiagnostic = Object.freeze(parsed);
            }
        } catch  {
        // Optional resource evidence must not change the original launch result.
        }
    }
    recordBuildIdentity(expected, actual) {
        const digest = (value)=>{
            if (typeof value !== 'string' || /^[A-Za-z0-9_-]{1,256}$/u.exec(value)?.[0] !== value) {
                return undefined;
            }
            return (0,external_node_crypto_.createHash)('sha256').update(value).digest('hex');
        };
        const expectedDigest = digest(expected);
        const actualDigest = digest(actual);
        this.startup.buildIdentity = {
            ...expectedDigest === undefined ? {} : {
                expectedDigest
            },
            ...actualDigest === undefined ? {} : {
                actualDigest
            },
            actualState: actual === undefined ? 'missing' : actualDigest === undefined ? 'invalid' : 'string'
        };
    }
    recordHealthError(diagnostic) {
        if (!this.startupAtFailure) {
            // The authenticated response is authoritative over best-effort IPC observations.
            this.startup.healthError = diagnostic;
        }
    }
    recordCollectedHealthError(diagnostic) {
        if (this.canRecordSupplementalHealth()) {
            // Supplemental evidence belongs to the live snapshot; never rewrite the failure baseline.
            this.startup.healthError = diagnostic;
        }
    }
    recordHealthObservation(observation) {
        if (this.canRecordSupplementalHealth()) {
            this.startup.healthObservation = mergeDesktopWebRuntimeHealthObservation(this.startup.healthObservation, observation);
        }
    }
    allowHealthDiagnosticPush() {
        if (!this.canRecordSupplementalHealth()) {
            return;
        }
        this.healthPushAllowed = true;
        this.applyHealthDiagnosticPush();
    }
    applyHealthDiagnosticPush() {
        if (!this.healthPushAllowed || !this.healthPush || !this.canRecordSupplementalHealth()) {
            return;
        }
        this.startup.healthDiagnosticPushReceived = true;
        this.recordHealthObservation(this.healthPush.observation);
        if (this.healthPush.healthError) {
            this.startup.healthError = preferDesktopWebRuntimeHealthError(this.startup.healthError, this.healthPush.healthError);
        }
    }
    recordHealthDiagnosticCollection(outcome) {
        if (this.canRecordSupplementalHealth()) {
            this.startup.healthDiagnosticCollection = outcome;
        }
    }
    canRecordSupplementalHealth() {
        return this.startupAtFailure?.failureReason === 'health_timeout' || this.startupAtFailure?.failureReason === 'health_http_error' && (this.startupAtFailure.httpStatus ?? 0) >= 500;
    }
    recordFailureReason(reason) {
        this.startup.failureReason ??= reason;
    }
    recordRejectedListeningProof() {
        this.startup.listeningProofRejected = true;
    }
    recordStartupFailure(error) {
        const diagnostic = projectDesktopWebRuntimeStartupError(error);
        if (Object.keys(diagnostic).length > 0) {
            this.startup.launchError ??= diagnostic;
        }
        this.freezeStartupFailure('launch_error');
    }
    getStartupSnapshot() {
        const installation = [
            ...this.installations.values()
        ].find((value)=>value.snapshot === this.startup && !value.stopped && value.phase === 'launch');
        const parentProcessSample = installation?.parentProcessSampler?.capture();
        const moduleLoad = this.currentModuleLoad();
        return {
            webRuntime: {
                ...this.startup,
                ...parentProcessSample ? {
                    parentProcessSample
                } : {},
                ...moduleLoad ? {
                    moduleLoad
                } : {},
                ...this.startup.childPhase === undefined ? {} : {
                    childPhaseElapsedMs: this.startupAtFailure?.childPhaseElapsedMs ?? this.childPhaseElapsedMs()
                },
                stageElapsedMs: this.startup.stage === 'not_started' ? 0 : this.startupAtFailure?.stageElapsedMs ?? this.stageElapsedMs()
            },
            ...this.startupAtFailure ? {
                webRuntimeAtFailure: {
                    ...this.startupAtFailure
                }
            } : {}
        };
    }
    createStartupSnapshot() {
        return {
            stage: 'not_started',
            stageElapsedMs: 0,
            transport: process.platform === 'win32' ? 'named_pipe' : 'unix_socket',
            processState: 'not_started',
            terminationRequested: false
        };
    }
    stageElapsedMs() {
        return Math.max(0, Math.round(performance.now() - this.stageStartedAt));
    }
    childPhaseElapsedMs() {
        if (this.childPhaseStartedAt === undefined) {
            return 0;
        }
        return Math.max(0, Math.round(performance.now() - this.childPhaseStartedAt));
    }
    freezeStartupFailure(reason) {
        if (this.startupAtFailure) {
            return;
        }
        const installation = [
            ...this.installations.values()
        ].find((value)=>value.snapshot === this.startup && !value.stopped);
        if (installation?.parentProcessSampler) {
            this.startup.parentProcessSample = installation.parentProcessSampler.capture(true);
        }
        const moduleLoad = this.currentModuleLoad();
        if (moduleLoad) {
            this.startup.moduleLoad = moduleLoad;
        }
        this.startup.firstFailure = reason;
        this.failureObservedAt = performance.now();
        this.startupAtFailure = Object.freeze({
            ...this.startup,
            ...this.startup.childPhase === undefined ? {} : {
                childPhaseElapsedMs: this.childPhaseElapsedMs()
            },
            stageElapsedMs: this.stageElapsedMs()
        });
    }
    attach(child, nonce, readProcessMetrics) {
        if (this.installations.has(child)) {
            return;
        }
        const stdout = child.stdout ? this.createOutputState(child.stdout, 'stdout') : undefined;
        const stderr = child.stderr ? this.createOutputState(child.stderr, 'stderr') : undefined;
        let installation;
        this.startup.processState = child.pid === undefined ? 'forked' : 'spawned';
        installation = {
            child,
            snapshot: this.startup,
            handleSpawn: ()=>{
                installation.snapshot.processState = 'spawned';
            },
            failureReported: false,
            handleError: (type)=>{
                this.recordFailure(installation, 'utility_process_error', undefined, type);
            },
            handleExit: (code)=>{
                if (!installation.stopped && installation.snapshot.stage === 'listening') {
                    this.recordFailureReason('listening_exit');
                }
                installation.snapshot.processState = 'exited';
                installation.snapshot.exitCode = code;
                installation.snapshot.exitAfterTerminationRequested = installation.snapshot.terminationRequested;
                this.finishInstallation(installation);
                if (!installation.stopped) {
                    this.recordFailure(installation, 'unexpected_exit', code);
                }
                this.detachInstallation(installation);
            },
            handleMessage: (message)=>{
                this.handleMessage(installation, message);
            },
            ...stderr === undefined ? {} : {
                handleStderrData: (chunk)=>{
                    this.captureOutput(stderr, chunk);
                },
                handleStderrEnd: ()=>{
                    this.finishOutput(stderr);
                }
            },
            ...stdout === undefined ? {} : {
                handleStdoutData: (chunk)=>{
                    this.captureOutput(stdout, chunk);
                },
                handleStdoutEnd: ()=>{
                    this.finishOutput(stdout);
                }
            },
            nonce,
            ...readProcessMetrics ? {
                parentProcessSampler: new DesktopWebRuntimeParentProcessSampler(child, readProcessMetrics)
            } : {},
            phase: 'launch',
            ...stderr === undefined ? {} : {
                stderr
            },
            stopped: false,
            ...stdout === undefined ? {} : {
                stdout
            }
        };
        this.installations.set(child, installation);
        if (stdout && installation.handleStdoutData && installation.handleStdoutEnd) {
            stdout.stream.on('data', installation.handleStdoutData);
            stdout.stream.on('end', installation.handleStdoutEnd);
        }
        if (stderr && installation.handleStderrData && installation.handleStderrEnd) {
            stderr.stream.on('data', installation.handleStderrData);
            stderr.stream.on('end', installation.handleStderrEnd);
        }
        child.once('spawn', installation.handleSpawn);
        child.on('message', installation.handleMessage);
        child.on('error', installation.handleError);
        child.on('exit', installation.handleExit);
    }
    markRunning(child) {
        const installation = this.installations.get(child);
        if (installation && !installation.stopped) {
            installation.phase = 'running';
            installation.parentProcessSampler?.stop();
        }
    }
    recordLaunchFailure(child, error) {
        const installation = this.installations.get(child);
        if (!installation) {
            return;
        }
        this.recordFailure(installation, 'launch_error', undefined, readDesktopWebRuntimeErrorCode(error));
    }
    async collectStartupDiagnostic(child) {
        const installation = this.installations.get(child);
        const frozen = this.startupAtFailure;
        if (!installation || installation.stopped || installation.snapshot !== this.startup || frozen?.failureReason !== 'listening_timeout') {
            return;
        }
        const result = await sampleWebRuntimeStartup(child, installation.nonce);
        if (installation.snapshot !== this.startup || this.startupAtFailure !== frozen) {
            return;
        }
        this.startup.startupDiagnosticCollection = result.outcome;
        if (result.outcome === 'collected') {
            this.startup.startupDiagnostic = Object.freeze({
                ...result.diagnostic
            });
        }
    }
    stop(child) {
        const installation = this.installations.get(child);
        if (!installation) {
            return;
        }
        installation.phase = 'shutdown';
        installation.stopped = true;
        installation.snapshot.terminationRequested = true;
        // Retain only one exit observer; output/message listeners are released immediately.
        // It records an actual cleanup exit without emitting another process failure.
        const snapshot = installation.snapshot;
        child.once('exit', (code)=>{
            snapshot.processState = 'exited';
            snapshot.exitCode = code;
            snapshot.exitAfterTerminationRequested = true;
        });
        this.finishInstallation(installation);
        this.detachInstallation(installation);
    }
    subscribe(listener) {
        this.listeners.add(listener);
        return Object.freeze({
            unsubscribe: ()=>{
                this.listeners.delete(listener);
            }
        });
    }
    appendOutput(state, value) {
        state.byteLength += Buffer.byteLength(value);
        if (state.truncated || value.length === 0) {
            return;
        }
        const next = takeDesktopWebRuntimeTextPrefix(`${state.buffered}${value}`);
        state.buffered = next.message;
        state.truncated = next.truncated;
    }
    captureOutput(state, chunk) {
        if (state.finished) {
            return;
        }
        let text;
        if (typeof chunk === 'string') {
            text = state.decoder.end() + chunk;
            state.decoder = new external_node_string_decoder_namespaceObject.StringDecoder('utf8');
        } else if (Buffer.isBuffer(chunk) || chunk instanceof Uint8Array) {
            text = state.decoder.write(Buffer.from(chunk));
        } else {
            return;
        }
        this.consumeOutput(state, text);
    }
    consumeOutput(state, text) {
        let offset = 0;
        let newline = text.indexOf('\n');
        while(newline >= 0){
            this.appendOutput(state, text.slice(offset, newline));
            this.flushOutput(state);
            offset = newline + 1;
            newline = text.indexOf('\n', offset);
        }
        this.appendOutput(state, text.slice(offset));
    }
    createOutputState(stream, streamName) {
        return {
            byteLength: 0,
            buffered: '',
            decoder: new external_node_string_decoder_namespaceObject.StringDecoder('utf8'),
            finished: false,
            stream,
            streamName,
            truncated: false
        };
    }
    detachInstallation(installation) {
        if (!this.installations.delete(installation.child)) {
            return;
        }
        const { child } = installation;
        installation.parentProcessSampler?.stop();
        this.detachOutputListeners(installation);
        child.removeListener('spawn', installation.handleSpawn);
        child.removeListener('message', installation.handleMessage);
        child.removeListener('error', installation.handleError);
        child.removeListener('exit', installation.handleExit);
    }
    detachOutputListeners(installation) {
        const { stderr, stdout } = installation;
        if (stdout && installation.handleStdoutData && installation.handleStdoutEnd) {
            stdout.stream.removeListener('data', installation.handleStdoutData);
            stdout.stream.removeListener('end', installation.handleStdoutEnd);
        }
        if (stderr && installation.handleStderrData && installation.handleStderrEnd) {
            stderr.stream.removeListener('data', installation.handleStderrData);
            stderr.stream.removeListener('end', installation.handleStderrEnd);
        }
    }
    emitDiagnostic(diagnostic) {
        for (const listener of this.listeners){
            try {
                listener(diagnostic);
            } catch  {
            // One consumer must not interfere with the UtilityProcess or another consumer.
            }
        }
    }
    finishInstallation(installation) {
        this.detachOutputListeners(installation);
        if (installation.stdout) {
            this.finishOutput(installation.stdout);
        }
        if (installation.stderr) {
            this.finishOutput(installation.stderr);
        }
    }
    finishOutput(state) {
        if (state.finished) {
            return;
        }
        try {
            let chunk = state.stream.read();
            while(chunk !== null){
                this.captureOutput(state, chunk);
                chunk = state.stream.read();
            }
        } catch  {
        // Stream shutdown is best effort and must not block application quit.
        }
        try {
            this.consumeOutput(state, state.decoder.end());
            if (state.byteLength > 0 || state.buffered.length > 0) {
                this.flushOutput(state);
            }
        } catch  {
        // Final stream processing is best effort and must not block application quit.
        } finally{
            state.finished = true;
        }
    }
    flushOutput(state) {
        const message = state.buffered.endsWith('\r') ? state.buffered.slice(0, -1) : state.buffered;
        const byteLength = state.byteLength;
        const truncated = state.truncated;
        state.byteLength = 0;
        state.buffered = '';
        state.truncated = false;
        if (message.length === 0) {
            return;
        }
        this.emitDiagnostic({
            byteLength,
            kind: 'process-output',
            message,
            stream: state.streamName,
            truncated
        });
    }
    handleMessage(installation, value) {
        if (installation.stopped || this.installations.get(installation.child) !== installation) {
            return;
        }
        const message = parseDesktopWebRuntimeDiagnosticMessage(value, installation.nonce);
        if (!message) {
            return;
        }
        const { diagnostic } = message;
        if (diagnostic.kind === 'startup-resource') {
            if (installation.snapshot === this.startup && installation.phase === 'launch') {
                this.recordResourceDiagnostic(diagnostic.resourceDiagnostic);
            }
            return;
        }
        if (diagnostic.kind === 'startup-module') {
            if (!this.startupAtFailure && installation.snapshot === this.startup && installation.phase === 'launch' && (this.startup.moduleLoad?.sequence ?? 0) < diagnostic.moduleLoad.sequence) {
                this.startup.moduleLoad = Object.freeze({
                    ...diagnostic.moduleLoad,
                    observedAgeMs: 0
                });
                this.moduleObservedAt = performance.now();
            }
            return;
        }
        if (diagnostic.kind === 'startup-phase') {
            if (!this.startupAtFailure && installation.snapshot === this.startup) {
                installation.snapshot.childPhase = diagnostic.phase;
                this.childPhaseStartedAt = performance.now();
            } else if (installation.snapshot === this.startup && installation.phase === 'launch' && this.failureObservedAt !== undefined) {
                installation.snapshot.postFailureChildPhase = Object.freeze({
                    phase: diagnostic.phase,
                    observedAfterFailureMs: Math.min(60000, Math.max(0, Math.round(performance.now() - this.failureObservedAt)))
                });
            }
            return;
        }
        if (diagnostic.kind === 'startup-error') {
            installation.snapshot.childError ??= diagnostic.error;
            return;
        }
        if (diagnostic.kind === 'health-error') {
            if (!this.startupAtFailure && installation.snapshot === this.startup && installation.phase === 'launch' && installation.snapshot.stage === 'health_response') {
                installation.snapshot.healthError = preferDesktopWebRuntimeHealthError(installation.snapshot.healthError, diagnostic.healthError);
            }
            return;
        }
        if (diagnostic.kind === 'health-observation') {
            if (installation.snapshot === this.startup && installation.phase === 'launch' && installation.snapshot.stage === 'health_response' && this.healthPushMessages < 16) {
                this.healthPushMessages += 1;
                this.healthPush = {
                    observation: diagnostic.observation,
                    ...diagnostic.healthError ? {
                        healthError: diagnostic.healthError
                    } : {}
                };
                this.applyHealthDiagnosticPush();
            }
            return;
        }
        if (diagnostic.kind === 'process-failure') {
            this.recordFailure(installation, diagnostic.reason, undefined, diagnostic.errorCode);
            return;
        }
        this.emitDiagnostic(diagnostic);
    }
    recordFailure(installation, reason, exitCode, errorCode) {
        if (installation.failureReported || installation.stopped) {
            return;
        }
        this.freezeStartupFailure(reason);
        installation.failureReported = true;
        this.emitDiagnostic({
            kind: 'process-failure',
            phase: installation.phase,
            reason,
            ...exitCode === undefined ? {} : {
                exitCode
            },
            ...errorCode === undefined ? {} : {
                errorCode
            }
        });
    }
    currentModuleLoad() {
        if (!this.startup.moduleLoad || this.moduleObservedAt === undefined) {
            return undefined;
        }
        return Object.freeze({
            ...this.startup.moduleLoad,
            observedAgeMs: Math.min(60000, Math.max(0, Math.round(performance.now() - this.moduleObservedAt)))
        });
    }
    constructor(){
        this.serviceName = WEB_RUNTIME_SERVICE_NAME;
        this.installations = new Map();
        this.listeners = new Set();
        this.startup = this.createStartupSnapshot();
        this.stageStartedAt = performance.now();
        this.healthPushAllowed = false;
        this.healthPushMessages = 0;
    }
}
DesktopWebRuntimeDiagnostics = __decorate([
    injectable()
], DesktopWebRuntimeDiagnostics);

;

export { DesktopWebRuntimeDiagnostics };
