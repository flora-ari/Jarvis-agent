import { uploadCrashArchive } from './transport';
import { CrashUploadStore } from './store';
import { protectTemporaryLogPath } from '../temporary-files/index';
import { cleanupTemporaryLogs } from '../temporary-files/index';
import { crashQueueReadFailureDiagnostic } from './diagnostics';
import { CrashUploadFailure } from './type';
import { CrashQueueFailure } from './queue-type';
import { nativeArtifactSourceName } from './native-artifact';
import { crashUploadFailureDiagnostic } from './diagnostics';
import { WINDOWS_LAUNCH_EVIDENCE_ID } from '../windows-launch-evidence/consts';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import * as external_node_path_ from 'node:path';













const ignoreFailure = async (promise)=>{
    try {
        await promise;
    } catch  {
    // Each operation reports its own failure; the serial queue must remain usable.
    }
};
/** One process-local owner per profile serializes durable uploads and subsequent replay. */ class CrashUploadQueue {
    constructor(config, report, upload = uploadCrashArchive, artifactLane){
        this.config = config;
        this.report = report;
        this.upload = upload;
        this.artifactLane = artifactLane;
        this.tail = Promise.resolve();
        this.flights = new Map();
        this.store = new CrashUploadStore(config);
    }
    enqueue(input) {
        return this.store.enqueue(input);
    }
    deliver(record, replay = false, signal, trafficLane) {
        const existing = this.flights.get(record.id);
        if (existing) {
            return existing;
        }
        const previous = this.tail;
        const flight = this.run(record, previous, replay, signal, trafficLane);
        this.flights.set(record.id, flight);
        return flight;
    }
    async replay() {
        const controller = new AbortController();
        const timer = setTimeout(()=>controller.abort(), this.budgetMs());
        try {
            for (const record of this.store.list()){
                if (this.artifactLane === undefined ? record.artifactKind === 'windows_native_full_dump' || record.artifactKind === 'windows_native_fatal_stderr' : this.artifactLane === 'logs' ? record.artifactKind !== undefined : record.artifactKind !== this.artifactLane) {
                    continue;
                }
                if (controller.signal.aborted) {
                    break;
                }
                await this.deliver(record, true, controller.signal);
            }
        } finally{
            clearTimeout(timer);
        }
    }
    async run(record, previous, replay, outerSignal, explicitTrafficLane) {
        const controller = new AbortController();
        const abort = ()=>controller.abort();
        let timer;
        let stopWaiting;
        if (outerSignal?.aborted) {
            controller.abort();
        }
        outerSignal?.addEventListener('abort', abort, {
            once: true
        });
        try {
            const deadline = new Promise((resolve)=>{
                stopWaiting = ()=>resolve(this.recordTimeout(record, replay));
                controller.signal.addEventListener('abort', stopWaiting, {
                    once: true
                });
                timer = setTimeout(abort, this.budgetMs(record));
                if (controller.signal.aborted) {
                    resolve(this.recordTimeout(record, replay));
                }
            });
            const operation = this.finish(record, previous, replay, controller.signal, explicitTrafficLane);
            // Keep the actual operation as the lock even if the caller's bounded wait expires.
            this.tail = ignoreFailure(operation);
            return await Promise.race([
                operation,
                deadline
            ]);
        } finally{
            clearTimeout(timer);
            outerSignal?.removeEventListener('abort', abort);
            if (stopWaiting) {
                controller.signal.removeEventListener('abort', stopWaiting);
            }
            controller.abort();
        }
    }
    recordTimeout(original, replay) {
        const current = this.store.read(original.id) ?? original;
        if (current.receipt) {
            return this.result(current, {
                upload_status: 'completed',
                log_upload_id: current.receipt
            }, replay);
        }
        const started = current.attempts > original.attempts;
        const result = this.result(current, {
            upload_status: 'queued',
            upload_operation: started ? 'upload' : 'queue',
            upload_failure_reason: started ? 'budget_timeout' : 'queue_wait_timeout'
        }, replay);
        try {
            this.store.save({
                ...current,
                lastFailure: result
            });
        } catch  {
        // Preserve the original pending record if writing additional diagnostics fails.
        }
        // Do not extend recovery's budget. The bounded reporter handles its own failure, and the
        // persisted lastFailure remains available even when shutdown interrupts delivery.
        this.emit(current, result, new AbortController().signal);
        return result;
    }
    async finish(record, previous, replay, signal, explicitTrafficLane) {
        try {
            return await this.perform(record, previous, replay, signal, explicitTrafficLane);
        } finally{
            this.flights.delete(record.id);
        }
    }
    async perform(original, previous, replay, signal, explicitTrafficLane) {
        await previous;
        const release = protectTemporaryLogPath(this.store.path(original.id));
        try {
            return await this.performOwned(original, replay, signal, explicitTrafficLane);
        } finally{
            release();
            cleanupTemporaryLogs(true);
        }
    }
    async performOwned(original, replay, signal, explicitTrafficLane) {
        let readFailure;
        let record = this.store.read(original.id, (failure)=>{
            readFailure = failure;
        });
        if (!record) {
            const result = this.result(original, {
                upload_status: 'failed',
                upload_operation: 'queue',
                upload_failure_reason: 'invalid_source',
                ...crashQueueReadFailureDiagnostic(readFailure)
            }, replay);
            await this.emit(original, result, signal);
            return result;
        }
        if (signal.aborted) {
            return this.result(record, {
                upload_status: 'queued',
                upload_failure_reason: 'timeout'
            }, replay);
        }
        try {
            if (record.terminalFailure) {
                throw new CrashUploadFailure('archive', record.terminalFailure);
            }
            if (!record.receipt) {
                const apiBaseUrl = this.config.crashUploadEndpoints?.[record.environment];
                if (!apiBaseUrl) {
                    throw new CrashQueueFailure('configuration', 'missing_endpoint');
                }
                this.store.prepareFullUpload(record);
                record = {
                    ...record,
                    attempts: record.attempts + 1
                };
                this.store.save(record);
                const controller = new AbortController();
                const abort = ()=>controller.abort();
                let requestTimedOut = false;
                let timer;
                let uploadStartedAt;
                const dump = this.isDump(record);
                const onUploadStart = ()=>{
                    this.store.releaseRedundantFullPayload(record);
                    if (uploadStartedAt !== undefined) {
                        return;
                    }
                    uploadStartedAt = performance.now();
                    timer = setTimeout(()=>{
                        requestTimedOut = true;
                        abort();
                    }, dump ? (/* inlined export .NATIVE_DUMP_REQUEST_TIMEOUT_MS */90000) : (/* inlined export .CRASH_UPLOAD_REQUEST_TIMEOUT_MS */10000));
                };
                if (!dump) {
                    onUploadStart();
                }
                signal.addEventListener('abort', abort, {
                    once: true
                });
                try {
                    let trafficLane = explicitTrafficLane ?? null;
                    if (explicitTrafficLane === undefined) {
                        try {
                            trafficLane = this.config.resolveTrafficLane?.() ?? null;
                        } catch  {
                            trafficLane = null;
                        }
                    }
                    const receipt = await this.upload({
                        record,
                        sourcePath: (0,external_node_path_.join)(this.store.path(record.id), record.trigger === 'native_crash' ? nativeArtifactSourceName(record.artifactKind) : 'source.ndjson'),
                        archivePath: (0,external_node_path_.join)(this.store.path(record.id), 'archive.zip'),
                        apiBaseUrl,
                        ...trafficLane ? {
                            trafficLane
                        } : {},
                        signal: controller.signal,
                        onUploadStart
                    });
                    // Persist the real server receipt before telemetry or removal. A restart retries only
                    // correlation when the archive has already been acknowledged.
                    record = {
                        ...record,
                        receipt,
                        ...uploadStartedAt === undefined ? {} : {
                            uploadDurationMs: Math.round(performance.now() - uploadStartedAt)
                        }
                    };
                    this.store.save(record);
                } catch (error) {
                    if (requestTimedOut) {
                        throw new CrashUploadFailure('upload', 'request_timeout', {
                            cause: error
                        });
                    }
                    throw error;
                } finally{
                    clearTimeout(timer);
                    signal.removeEventListener('abort', abort);
                    controller.abort();
                }
            }
            const result = this.result(record, {
                upload_status: 'completed',
                log_upload_id: record.receipt
            }, replay);
            const reported = await this.emit(record, result, signal);
            if (reported) {
                this.store.remove(record.id);
            }
            return result;
        } catch (error) {
            const terminalFailure = error instanceof CrashUploadFailure && (record.artifactKind === 'windows_native_full_dump' && (error.reason === 'archive_too_large' || error.reason === 'source_too_large') || this.isDump(record) && error.reason === 'compression_timeout') ? error.reason : undefined;
            const terminal = terminalFailure !== undefined;
            const result = this.result(record, {
                upload_status: terminal ? 'failed' : 'queued',
                ...crashUploadFailureDiagnostic(error)
            }, replay);
            let saved = false;
            try {
                this.store.save({
                    ...record,
                    ...terminalFailure === undefined ? {} : {
                        terminalFailure
                    },
                    lastFailure: result
                });
                saved = true;
            } catch  {
            // The original durable record/ZIP is retained; never recurse through logging failures.
            }
            if (terminal && !saved) {
                return this.result(record, {
                    upload_status: 'queued',
                    upload_operation: 'queue',
                    upload_failure_reason: 'storage_failed'
                }, replay);
            }
            const reported = await this.emit(record, result, signal);
            if (terminal && reported) {
                this.store.remove(record.id);
            }
            return result;
        }
    }
    result(record, fields, replay) {
        return {
            ...fields,
            diagnostic_upload_id: record.id,
            upload_trigger: record.trigger,
            ...record.diagnosticReportId ? {
                diagnostic_report_id: record.diagnosticReportId,
                revision: record.diagnosticRevision
            } : {},
            upload_attempt: record.attempts,
            upload_replayed: replay,
            ...record.artifactKind === undefined ? {} : {
                artifact_kind: record.artifactKind
            },
            ...record.artifactKind === undefined ? {} : {
                source_bytes: record.sourceBytes
            },
            ...record.sourceSha256 === undefined ? {} : {
                source_sha256: record.sourceSha256
            },
            ...record.captureDurationMs === undefined ? {} : {
                capture_duration_ms: record.captureDurationMs
            },
            ...record.captureReason === undefined ? {} : {
                capture_reason: record.captureReason
            },
            ...record.payloadCompression === undefined ? {} : {
                payload_compression: record.payloadCompression
            },
            ...record.payloadCompressionPreset === undefined ? {} : {
                payload_compression_preset: record.payloadCompressionPreset
            },
            ...record.uploadDurationMs === undefined ? {} : {
                upload_duration_ms: record.uploadDurationMs
            },
            ...record.launchAttemptId === undefined ? {} : {
                launch_attempt_id: record.launchAttemptId
            },
            ...record.crashReportId === undefined ? {} : {
                crash_report_id: record.crashReportId
            }
        };
    }
    isDump(record) {
        return record.artifactKind === 'windows_native_minidump' || record.artifactKind === 'windows_native_full_dump';
    }
    budgetMs(record) {
        const dump = record === undefined ? this.artifactLane === undefined || this.artifactLane === 'windows_native_minidump' || this.artifactLane === 'windows_native_full_dump' : this.isDump(record);
        return dump ? (/* inlined export .NATIVE_DUMP_UPLOAD_BUDGET_MS */720000) : (/* inlined export .CRASH_UPLOAD_BUDGET_MS */30000);
    }
    async emit(record, payload, signal) {
        if (signal.aborted) {
            return false;
        }
        let timeout;
        try {
            const deadline = new Promise((resolve)=>{
                timeout = setTimeout(()=>resolve(false), (/* inlined export .CRASH_UPLOAD_REPORT_TIMEOUT_MS */5000));
            });
            const evidence = record.trigger === 'windows_launch_evidence' ? this.store.readEvidenceEntry(record) : undefined;
            return await Promise.race([
                this.report({
                    id: record.trigger === 'windows_launch_evidence' ? WINDOWS_LAUNCH_EVIDENCE_ID : payload.upload_status === 'completed' ? 'crash_log_upload_completed' : 'crash_log_upload_failed',
                    anonymous: true,
                    issue: false,
                    level: record.trigger === 'windows_launch_evidence' ? base_LogLevel.Warning : payload.upload_status === 'completed' ? base_LogLevel.Info : base_LogLevel.Warning,
                    layer: 'node',
                    time: Date.now(),
                    platform: record.platform,
                    app_version: record.appVersion,
                    runtime_environment: record.environment,
                    payload: {
                        ...evidence?.payload,
                        ...payload
                    }
                }),
                deadline
            ]);
        } catch  {
            return false;
        } finally{
            clearTimeout(timeout);
        }
    }
}

;

export { ignoreFailure, CrashUploadQueue };
