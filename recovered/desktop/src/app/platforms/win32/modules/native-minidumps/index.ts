import { NATIVE_DUMP_UUID } from './consts';
import { preparePrivateDumpDirectory } from './utils';
import { WINDOWS_CRASH_MONITOR_OPT_IN_ENV } from './consts';
import { WINDOWS_CRASH_MONITOR_NAME } from './consts';
import { WINDOWS_RUNTIME_DUMP_HELPER_NAME } from './consts';
import { writeDumpManifest } from './utils';
import { writePrivateDumpText } from './utils';
import { disarmLaunchCapture } from './utils';
import { readPrivateDumpFile } from './utils';
import { readCaptureStatus } from './utils';
import { readMonitorCompletion } from './utils';
import { NATIVE_DUMP_MANIFEST } from './consts';
import { readDumpManifest } from './utils';
import { NATIVE_DUMP_MAX_AGE_MS } from './consts';
import { uploadClientNodeNativeMinidump } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/crash-upload/index';
import { uploadClientNodeNativeArtifact } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/crash-upload/index';
import { DesktopConfiguration } from '../../../../modules/configuration/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_timers_promises_namespaceObject from 'node:timers/promises';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













const ARTIFACT_SUFFIXES = [
    '.dmp',
    '.full.dmp',
    '.fatal-stderr.txt'
];
const ARTIFACT_DIAGNOSTIC_PREFIXES = {
    '.dmp': 'nativeHostMiniDump',
    '.full.dmp': 'nativeHostFullDump',
    '.fatal-stderr.txt': 'nativeHostFatalStderr'
};
const DIAGNOSTIC_UPLOAD_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
class WindowsNativeMinidumps {
    /** Called only after the profile lock, reset and inspection restart barriers. */ prepare(attemptId) {
        try {
            if (!NATIVE_DUMP_UUID.test(attemptId)) {
                return;
            }
            if (this.attemptId !== attemptId) {
                this.monitorPrepared = false;
                this.observedHostExit = undefined;
            }
            const config = this.configuration.logsConfig;
            if (config.platform !== 'windows') {
                return;
            }
            const logs = (0,external_node_path_.dirname)(config.filePath);
            const root = (0,external_node_path_.join)(logs, 'native-minidumps');
            const region = (0,external_node_path_.join)(root, config.region);
            const directory = (0,external_node_path_.join)(region, 'windows');
            for (const path of [
                logs,
                root,
                region,
                directory
            ]){
                preparePrivateDumpDirectory(path);
            }
            this.config = config;
            this.ownedDirectories = [
                logs,
                root,
                region,
                directory
            ];
            this.directory = directory;
            this.attemptId = attemptId;
            this.prune();
            this.track(this.replay());
        } catch  {
        // Capture is optional diagnostics; unavailable storage cannot prevent Native startup.
        }
    }
    prepareHost(launch) {
        // A retry may fall back to the direct Host; never attribute its exit to an older launcher.
        this.monitorPrepared = false;
        this.observedHostExit = undefined;
        const { config, directory, attemptId } = this;
        if (!config || !directory || !attemptId || (0,external_node_path_.basename)(launch.binaryPath) !== 'TodayWindowsPlatformHost.exe') {
            return launch;
        }
        try {
            const hostDirectory = (0,external_node_path_.dirname)(launch.binaryPath);
            const optInMonitor = (launch.environment[WINDOWS_CRASH_MONITOR_OPT_IN_ENV] ?? process.env[WINDOWS_CRASH_MONITOR_OPT_IN_ENV]) === '1';
            let monitorPath;
            if (optInMonitor) {
                try {
                    const candidate = (0,external_node_path_.join)(hostDirectory, WINDOWS_CRASH_MONITOR_NAME);
                    const state = (0,external_node_fs_namespaceObject.lstatSync)(candidate);
                    if (state.isFile() && !state.isSymbolicLink()) {
                        monitorPath = candidate;
                    }
                } catch  {
                // Opt-in monitor unavailable; continue with direct Host launch.
                }
            }
            let hasRuntimeDumpHelper = false;
            try {
                const helper = (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(hostDirectory, WINDOWS_RUNTIME_DUMP_HELPER_NAME));
                hasRuntimeDumpHelper = helper.isFile() && !helper.isSymbolicLink();
            } catch  {
            // Missing official createdump.exe must not prevent Native startup or fatal-stderr capture.
            }
            this.prune();
            if (this.manifestNames().length >= (/* inlined export .NATIVE_DUMP_MAX_RECORDS */4)) {
                return launch;
            }
            const manifest = {
                version: 1,
                id: (0,external_node_crypto_.randomUUID)(),
                launchAttemptId: attemptId,
                appVersion: config.appVersion,
                environment: config.defaultEnvironment,
                createdAt: Date.now()
            };
            writeDumpManifest((0,external_node_path_.join)(directory, `${manifest.id}.json`), manifest);
            this.active = manifest;
            this.fullStatus = undefined;
            this.miniStatus = undefined;
            this.currentCaptureId = manifest.id;
            this.currentCaptureAttemptId = manifest.launchAttemptId;
            this.observedProcessId = undefined;
            this.artifactDiagnostics = {};
            if (monitorPath) {
                try {
                    (0,external_node_fs_namespaceObject.writeFileSync)((0,external_node_path_.join)(directory, `${manifest.id}.startup`), '1\n', {
                        flag: 'wx',
                        mode: 384
                    });
                } catch  {
                // Live startup capture is optional even when the monitor can still collect crashes.
                }
                if (hasRuntimeDumpHelper) {
                    try {
                        writePrivateDumpText((0,external_node_path_.join)(directory, `${manifest.id}.launch`), '1\n');
                    } catch  {
                    // An older/missing helper must not prevent the existing mini capture or Native startup.
                    }
                }
                this.monitorPrepared = true;
                return {
                    binaryPath: monitorPath,
                    environment: {
                        ...launch.environment,
                        TODAY_NATIVE_CRASH_DIRECTORY: directory,
                        TODAY_NATIVE_CRASH_ID: manifest.id
                    }
                };
            }
            this.monitorPrepared = false;
            // Production default: launch TodayWindowsPlatformHost.exe directly without a
            // DEBUG_ONLY_THIS_PROCESS debugger wrapper (which triggers AV quarantine/EPERM).
            // CoreCLR invokes the Microsoft-signed sibling createdump.exe only if the Host crashes.
            return {
                binaryPath: launch.binaryPath,
                environment: {
                    ...launch.environment,
                    ...hasRuntimeDumpHelper ? {
                        DOTNET_DbgEnableMiniDump: '1',
                        DOTNET_DbgMiniDumpType: '1',
                        DOTNET_DbgMiniDumpName: (0,external_node_path_.join)(directory, `${manifest.id}.dmp`),
                        DOTNET_EnableCrashReport: '0'
                    } : {
                        DOTNET_DbgEnableMiniDump: '0'
                    }
                }
            };
        } catch  {
            return launch;
        }
    }
    /** Only for a synchronous spawn failure before the prepared monitor returned a child. */ retireUnstartedMonitor() {
        const manifest = this.active;
        this.active = undefined;
        this.monitorPrepared = false;
        this.observedHostExit = undefined;
        this.currentCaptureId = undefined;
        this.currentCaptureAttemptId = undefined;
        this.observedProcessId = undefined;
        this.fullStatus = undefined;
        this.miniStatus = undefined;
        this.artifactDiagnostics = {};
        if (manifest) {
            this.remove(manifest.id);
        }
    }
    completeLaunch() {
        if (!this.active || !this.directory) {
            return;
        }
        for (const suffix of [
            '.startup',
            '.launch'
        ]){
            try {
                this.assertDirectory();
                const path = (0,external_node_path_.join)(this.directory, `${this.active.id}${suffix}`);
                if (suffix === '.startup') {
                    try {
                        (0,external_node_fs_namespaceObject.rmSync)(path, {
                            force: true
                        });
                        continue;
                    } catch  {
                    // If deletion is denied, try to revoke the marker in place.
                    }
                }
                try {
                    disarmLaunchCapture(path);
                } finally{
                    // Still revoke by deletion if writing is denied or a reader held the file.
                    (0,external_node_fs_namespaceObject.rmSync)(path, {
                        force: true
                    });
                }
            } catch  {
            // Capture failure cannot replace the original launch/shutdown result.
            }
        }
    }
    async captureStartupStdoutClose() {
        const { active, directory } = this;
        if (!this.monitorPrepared || !active || !directory) {
            return;
        }
        let outcome = 'unavailable';
        try {
            this.assertDirectory();
            const marker = (0,external_node_path_.join)(directory, `${active.id}.startup`);
            if (readPrivateDumpFile(marker, 2) !== '1\n') {
                return;
            }
            const completion = (0,external_node_path_.join)(directory, `${active.id}.done`);
            const status = (0,external_node_path_.join)(directory, `${active.id}.mini.status`);
            const deadline = performance.now() + (/* inlined export .NATIVE_STARTUP_STDOUT_CAPTURE_WAIT_MS */6000);
            (0,external_node_fs_namespaceObject.writeFileSync)((0,external_node_path_.join)(directory, `${active.id}.stdout-close`), '1\n', {
                flag: 'wx',
                mode: 384
            });
            outcome = 'timed_out';
            while(performance.now() < deadline){
                this.assertDirectory();
                if (readCaptureStatus(status, 32 * 1024 * 1024)) {
                    outcome = 'monitor_reported';
                    break;
                }
                if (this.active !== active || readMonitorCompletion(completion)) {
                    outcome = 'host_exited';
                    break;
                }
                await (0,external_node_timers_promises_namespaceObject.setTimeout)(50);
            }
        } catch  {
        // A missing/old monitor or inaccessible spool cannot block failed startup cleanup.
        } finally{
            if (this.currentCaptureId === active.id) {
                this.artifactDiagnostics = {
                    ...this.artifactDiagnostics,
                    nativeHostStartupStdoutCaptureOutcome: outcome
                };
                this.notifyEvidence();
            }
        }
    }
    captureFatalStderr(text) {
        if (!text || !this.active || !this.directory) {
            return;
        }
        const temporary = (0,external_node_path_.join)(this.directory, `${this.active.id}.fatal-stderr.txt.partial`);
        const path = (0,external_node_path_.join)(this.directory, `${this.active.id}.fatal-stderr.txt`);
        try {
            this.assertDirectory();
            if (Buffer.byteLength(text, 'utf8') > (/* inlined export .NATIVE_FATAL_STDERR_MAX_BYTES */65536)) {
                return;
            }
            try {
                const existing = (0,external_node_fs_namespaceObject.lstatSync)(path);
                if (!existing.isFile() || existing.isSymbolicLink()) {
                    return;
                }
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    return;
                }
            }
            writePrivateDumpText(temporary, text);
            (0,external_node_fs_namespaceObject.renameSync)(temporary, path);
        } catch  {
        // Raw output is optional private evidence, never a startup precondition or telemetry payload.
        } finally{
            try {
                (0,external_node_fs_namespaceObject.rmSync)(temporary, {
                    force: true
                });
            } catch  {
            // A later launch can reclaim this capture-owned partial.
            }
        }
    }
    getCaptureDiagnostics() {
        if (this.active && this.directory) {
            try {
                this.assertDirectory();
                this.fullStatus = readCaptureStatus((0,external_node_path_.join)(this.directory, `${this.active.id}.full.status`)) ?? this.fullStatus;
                this.miniStatus = readCaptureStatus((0,external_node_path_.join)(this.directory, `${this.active.id}.mini.status`), 32 * 1024 * 1024) ?? this.miniStatus;
            } catch  {
            // Optional capture metadata cannot interrupt startup failure reporting.
            }
        }
        const stdoutCapture = this.artifactDiagnostics.nativeHostStartupStdoutCaptureOutcome;
        return {
            ...stdoutCapture === undefined ? {} : {
                nativeHostStartupStdoutCaptureOutcome: stdoutCapture
            },
            ...this.monitorPrepared ? {
                nativeHostExitCodeOwner: 'crash_monitor'
            } : {},
            ...this.monitorPrepared && this.observedHostExit ? {
                nativeHostObservedExitCode: this.observedHostExit.exitCode,
                nativeHostObservedExitSource: this.observedHostExit.source,
                ...this.observedHostExit.exceptionCode === undefined ? {} : {
                    nativeHostObservedExceptionCode: this.observedHostExit.exceptionCode
                },
                ...this.observedHostExit.fatalMarker === undefined ? {} : {
                    nativeHostObservedFatalMarker: this.observedHostExit.fatalMarker
                }
            } : {},
            ...this.fullStatus ? {
                nativeHostFullDumpStatus: this.fullStatus.status,
                nativeHostFullDumpDurationMs: this.fullStatus.captureDurationMs,
                nativeHostFullDumpBytes: this.fullStatus.bytes,
                ...this.fullStatus.failureStage ? {
                    nativeHostFullDumpFailureStage: this.fullStatus.failureStage
                } : {},
                ...this.fullStatus.win32ErrorCode === undefined ? {} : {
                    nativeHostFullDumpWin32ErrorCode: this.fullStatus.win32ErrorCode
                },
                ...this.fullStatus.workerExitCode === undefined ? {} : {
                    nativeHostFullDumpWorkerExitCode: this.fullStatus.workerExitCode
                },
                ...this.fullStatus.workerProgressStatus === undefined ? {} : {
                    nativeHostFullDumpWorkerProgressStatus: this.fullStatus.workerProgressStatus
                },
                ...this.fullStatus.workerStage === undefined ? {} : {
                    nativeHostFullDumpWorkerStage: this.fullStatus.workerStage
                }
            } : {},
            ...this.miniStatus ? {
                nativeHostMiniDumpStatus: this.miniStatus.status,
                nativeHostMiniDumpCaptureReason: this.miniStatus.captureReason,
                nativeHostMiniDumpDurationMs: this.miniStatus.captureDurationMs,
                nativeHostMiniDumpBytes: this.miniStatus.bytes,
                ...this.miniStatus.failureStage ? {
                    nativeHostMiniDumpFailureStage: this.miniStatus.failureStage
                } : {},
                ...this.miniStatus.win32ErrorCode === undefined ? {} : {
                    nativeHostMiniDumpWin32ErrorCode: this.miniStatus.win32ErrorCode
                },
                ...this.miniStatus.workerExitCode === undefined ? {} : {
                    nativeHostMiniDumpWorkerExitCode: this.miniStatus.workerExitCode
                },
                ...this.miniStatus.workerProgressStatus === undefined ? {} : {
                    nativeHostMiniDumpWorkerProgressStatus: this.miniStatus.workerProgressStatus
                },
                ...this.miniStatus.workerStage === undefined ? {} : {
                    nativeHostMiniDumpWorkerStage: this.miniStatus.workerStage
                }
            } : {}
        };
    }
    setEvidenceObserver(observer) {
        this.evidenceObserver = observer;
    }
    getRuntimeDiagnostics() {
        const capture = this.getCaptureDiagnostics();
        if (!this.currentCaptureId) {
            return capture;
        }
        if (this.active) {
            try {
                this.observedProcessId = this.readProcessId(this.active.id) ?? this.observedProcessId;
                for (const suffix of this.artifactSuffixes(this.active)){
                    Object.assign(this.artifactDiagnostics, {
                        [`${ARTIFACT_DIAGNOSTIC_PREFIXES[suffix]}Captured`]: true
                    });
                }
            } catch  {
            // Capture metadata is optional and never exposes filesystem paths.
            }
        }
        return {
            ...capture,
            nativeHostCaptureId: this.currentCaptureId,
            nativeHostCaptureLaunchAttemptId: this.currentCaptureAttemptId,
            ...this.observedProcessId === undefined ? {} : {
                nativeHostObservedProcessId: this.observedProcessId
            },
            nativeHostMiniDumpCaptured: false,
            nativeHostFullDumpCaptured: false,
            nativeHostFatalStderrCaptured: false,
            ...this.artifactDiagnostics
        };
    }
    /** The debugger launcher has its own PID; foreground permission belongs to the actual Host. */ processId(fallback) {
        if (!this.active || !this.directory) {
            return fallback;
        }
        try {
            this.assertDirectory();
            return this.readProcessId(this.active.id) ?? fallback;
        } catch  {
        // An optional capture metadata failure must not expose a path or replace the RPC error.
        }
        return fallback;
    }
    /** Memory diagnostics must never attribute the monitor's fallback PID to the Native Host. */ getNativeProcessIdForDiagnostics() {
        if (!this.active || !this.directory) {
            return undefined;
        }
        try {
            this.assertDirectory();
            return this.readProcessId(this.active.id);
        } catch  {
            return undefined;
        }
    }
    hostExited(fatalStderr) {
        const manifest = this.active;
        this.captureFatalStderr(fatalStderr);
        if (this.monitorPrepared && manifest && this.directory) {
            try {
                this.assertDirectory();
                const completion = readMonitorCompletion((0,external_node_path_.join)(this.directory, `${manifest.id}.done`));
                if (completion?.version === 1) {
                    this.observedHostExit = completion;
                }
            } catch  {
            // Missing or invalid monitor evidence never changes the observed launcher outcome.
            }
        }
        this.getRuntimeDiagnostics();
        this.active = undefined;
        this.notifyEvidence();
        if (!manifest || !this.directory) {
            return;
        }
        try {
            if (this.artifactSuffixes(manifest).length > 0) {
                this.track(this.upload(manifest, true));
            } else {
                this.remove(manifest.id);
            }
        } catch  {
            this.remove(manifest.id);
        }
    }
    /** The caller first waits for Host stdio close, so its final artifacts are already tracked. */ async waitForUploads() {
        while(this.pendingUploads.size > 0){
            await Promise.allSettled([
                ...this.pendingUploads
            ]);
        }
    }
    hasPendingCrashDiagnostics() {
        const id = this.currentCaptureId;
        if (!id) {
            return false;
        }
        if (this.uploading.has(id)) {
            return true;
        }
        try {
            return this.active?.id === id && this.artifactSuffixes(this.active).length > 0;
        } catch  {
            return false;
        }
    }
    track(upload) {
        this.pendingUploads.add(upload);
        upload.then(()=>this.pendingUploads.delete(upload), ()=>this.pendingUploads.delete(upload));
    }
    notifyEvidence() {
        try {
            this.evidenceObserver?.();
        } catch  {
        // An observer failure cannot delay artifact capture, upload or Native shutdown.
        }
    }
    recordArtifactUpload(manifest, suffix, result) {
        if (manifest.id !== this.currentCaptureId) {
            return;
        }
        const prefix = ARTIFACT_DIAGNOSTIC_PREFIXES[suffix];
        const status = result.upload_status;
        if (status === 'pending' || status === 'completed' || status === 'queued' || status === 'failed') {
            Object.assign(this.artifactDiagnostics, {
                [`${prefix}UploadStatus`]: status
            });
        } else {
            Object.assign(this.artifactDiagnostics, {
                [`${prefix}UploadStatus`]: 'failed'
            });
        }
        for (const [key, field] of [
            [
                'diagnostic_upload_id',
                'DiagnosticUploadId'
            ],
            [
                'log_upload_id',
                'LogUploadId'
            ]
        ]){
            const id = result[key];
            if (typeof id === 'string' && DIAGNOSTIC_UPLOAD_UUID.test(id)) {
                Object.assign(this.artifactDiagnostics, {
                    [`${prefix}${field}`]: id
                });
            }
        }
        this.notifyEvidence();
    }
    manifestNames() {
        this.assertDirectory();
        return (0,external_node_fs_namespaceObject.readdirSync)(this.directory).filter((name)=>{
            const id = NATIVE_DUMP_MANIFEST.exec(name)?.[1];
            return id !== undefined && NATIVE_DUMP_UUID.test(id);
        });
    }
    prune() {
        const directory = this.directory;
        for (const name of this.manifestNames()){
            const id = name.slice(0, -5);
            if (id === this.active?.id || this.uploading.has(id)) {
                continue;
            }
            try {
                const manifest = readDumpManifest((0,external_node_path_.join)(directory, name), id);
                let capturedAt;
                try {
                    const suffix = this.artifactSuffixes(manifest)[0];
                    if (suffix) {
                        capturedAt = this.captureTime(manifest, suffix);
                    }
                } catch  {
                // Missing final dump is a launch reservation, not a pending upload.
                }
                if (capturedAt !== undefined) {
                    if (Date.now() - capturedAt > NATIVE_DUMP_MAX_AGE_MS) {
                        this.remove(id);
                    }
                    continue;
                }
                try {
                    if (readMonitorCompletion((0,external_node_path_.join)(directory, `${id}.done`)) !== undefined) {
                        this.remove(id);
                        continue;
                    }
                } catch  {
                // The old monitor has not published its completion marker.
                }
                if (Date.now() - manifest.createdAt > NATIVE_DUMP_MAX_AGE_MS) {
                    this.remove(id);
                    continue;
                }
                if (Date.now() - manifest.createdAt < (/* inlined export .NATIVE_DUMP_SETTLING_MS */30000)) {
                    continue;
                }
                const pid = this.readProcessId(id);
                if (pid !== undefined) {
                    try {
                        process.kill(pid, 0);
                        continue;
                    } catch (error) {
                        if (error.code !== 'ESRCH') {
                            continue;
                        }
                    }
                }
                if (Date.now() - manifest.createdAt >= (/* inlined export .NATIVE_DUMP_SETTLING_MS */30000)) {
                    this.remove(id);
                }
            } catch  {
                this.remove(id);
            }
        }
    }
    async replay() {
        try {
            const uploads = [];
            for (const name of this.manifestNames().slice(0, (/* inlined export .NATIVE_DUMP_MAX_RECORDS */4))){
                const id = name.slice(0, -5);
                if (id === this.active?.id || this.uploading.has(id)) {
                    continue;
                }
                const manifest = readDumpManifest((0,external_node_path_.join)(this.directory, name), id);
                if (this.artifactSuffixes(manifest).length === 0) {
                    continue;
                }
                uploads.push(this.upload(manifest));
            }
            await Promise.all(uploads);
        } catch  {
        // The durable upload queue remains independently replayable.
        }
    }
    async upload(manifest, closed = false) {
        if (!this.config || !this.directory || this.uploading.has(manifest.id)) {
            return;
        }
        this.uploading.add(manifest.id);
        try {
            const settled = closed || this.isSettled(manifest);
            // Independent artifacts start together; a large Full never prevents mini/stderr enqueue.
            await Promise.all(this.artifactSuffixes(manifest).map(async (suffix)=>{
                try {
                    if (suffix !== '.dmp' && !settled) {
                        return;
                    }
                    this.recordArtifactUpload(manifest, suffix, {
                        upload_status: 'pending'
                    });
                    const status = readCaptureStatus((0,external_node_path_.join)(this.directory, `${manifest.id}${suffix === '.dmp' ? '.mini.status' : '.full.status'}`), suffix === '.dmp' ? 32 * 1024 * 1024 : undefined);
                    const input = {
                        sourceDirectory: this.directory,
                        fileName: `${manifest.id}${suffix}`,
                        launchAttemptId: manifest.launchAttemptId,
                        appVersion: manifest.appVersion,
                        environment: manifest.environment,
                        capturedAt: this.captureTime(manifest, suffix),
                        ...status ? {
                            captureDurationMs: status.captureDurationMs,
                            captureReason: status.captureReason
                        } : {}
                    };
                    const result = suffix === '.dmp' ? await uploadClientNodeNativeMinidump(this.config, input) : await uploadClientNodeNativeArtifact(this.config, {
                        ...input,
                        artifactKind: suffix === '.full.dmp' ? 'windows_native_full_dump' : 'windows_native_fatal_stderr'
                    });
                    this.recordArtifactUpload(manifest, suffix, result);
                    if (result.upload_status === 'completed' || result.upload_status === 'queued' || result.upload_status === 'failed' && typeof result.upload_failure_reason === 'string' && [
                        'archive_too_large',
                        'compression_timeout',
                        'source_too_large'
                    ].includes(result.upload_failure_reason)) {
                        this.assertDirectory();
                        (0,external_node_fs_namespaceObject.rmSync)((0,external_node_path_.join)(this.directory, `${manifest.id}${suffix}`), {
                            force: true
                        });
                    }
                } catch  {
                    this.recordArtifactUpload(manifest, suffix, {
                        upload_status: 'failed'
                    });
                // Keep just this source when persistence fails; other artifact receipts remain valid.
                }
            }));
            if (this.artifactSuffixes(manifest).length === 0 && settled) {
                this.remove(manifest.id);
            }
        } catch  {
        // Keep the private source for a later launch if enqueueing could not complete.
        } finally{
            this.uploading.delete(manifest.id);
        }
    }
    remove(id) {
        if (!this.directory || !NATIVE_DUMP_UUID.test(id)) {
            return;
        }
        try {
            this.assertDirectory();
        } catch  {
            return;
        }
        for (const suffix of [
            ...ARTIFACT_SUFFIXES,
            '.dmp.partial',
            '.dmp.crashreport.json',
            '.full.dmp.partial',
            '.fatal-stderr.txt.partial',
            '.full.status',
            '.full.status.partial',
            '.mini.status',
            '.mini.status.partial',
            '.full.worker-result',
            '.mini.worker-result',
            '.full.worker-progress',
            '.mini.worker-progress',
            '.capture-budget',
            '.launch',
            '.startup',
            '.stdout-close',
            '.pid',
            '.done',
            '.json'
        ]){
            try {
                (0,external_node_fs_namespaceObject.rmSync)((0,external_node_path_.join)(this.directory, `${id}${suffix}`), {
                    force: true
                });
            } catch  {
            // Cleanup is bounded to files owned by this capture ID.
            }
        }
    }
    assertDirectory() {
        for (const path of this.ownedDirectories){
            const state = (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (!state.isDirectory() || state.isSymbolicLink()) {
                throw new Error('The native dump directory changed.');
            }
        }
    }
    readProcessId(id) {
        try {
            const value = readPrivateDumpFile((0,external_node_path_.join)(this.directory, `${id}.pid`), 32).trim();
            const pid = Number(value);
            if (/^[1-9][0-9]{0,9}$/u.test(value) && Number.isSafeInteger(pid) && pid <= 0xffffffff) {
                return pid;
            }
        } catch  {
        // A missing PID marker cannot supply a process identity.
        }
        return undefined;
    }
    artifactSuffixes(manifest) {
        this.assertDirectory();
        return ARTIFACT_SUFFIXES.filter((suffix)=>{
            try {
                const state = (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(this.directory, `${manifest.id}${suffix}`));
                return state.isFile() && !state.isSymbolicLink();
            } catch  {
                return false;
            }
        });
    }
    isSettled(manifest) {
        try {
            if (readMonitorCompletion((0,external_node_path_.join)(this.directory, `${manifest.id}.done`)) !== undefined) {
                return true;
            }
        } catch  {
        // Never reclaim files while an older Host may still be writing its other artifacts.
        }
        const pid = this.readProcessId(manifest.id);
        if (pid !== undefined) {
            try {
                process.kill(pid, 0);
                return false;
            } catch (error) {
                if (error.code !== 'ESRCH') {
                    return false;
                }
            }
        }
        return this.artifactSuffixes(manifest).every((suffix)=>Date.now() - this.captureTime(manifest, suffix) >= (/* inlined export .NATIVE_DUMP_SETTLING_MS */30000));
    }
    captureTime(manifest, suffix = '.dmp') {
        this.assertDirectory();
        const state = (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(this.directory, `${manifest.id}${suffix}`));
        if (!state.isFile() || state.isSymbolicLink() || !Number.isFinite(state.mtimeMs)) {
            throw new Error('The native dump source is invalid.');
        }
        return Math.min(Date.now(), Math.max(manifest.createdAt, Math.floor(state.mtimeMs)));
    }
    constructor(){
        this.ownedDirectories = [];
        this.monitorPrepared = false;
        this.artifactDiagnostics = {};
        this.uploading = new Set();
        this.pendingUploads = new Set();
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], WindowsNativeMinidumps.prototype, "configuration", void 0);
WindowsNativeMinidumps = __decorate([
    injectable()
], WindowsNativeMinidumps);

;

export { ARTIFACT_SUFFIXES, ARTIFACT_DIAGNOSTIC_PREFIXES, DIAGNOSTIC_UPLOAD_UUID, WindowsNativeMinidumps };
