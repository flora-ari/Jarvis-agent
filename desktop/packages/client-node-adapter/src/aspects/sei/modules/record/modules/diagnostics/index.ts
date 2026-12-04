import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { recordErrorMetadata } from './utils';
import { isRecordDiagnosticIssue } from './utils';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { hashRecordDiagnosticValue } from './utils';
import { recordCapture } from '../../utils';
import { NUMBER_FIELDS } from './consts';
import { recordFailureSnapshot } from './snapshot';
import { base_RecordFailureReason } from '../../../../../../../../platform-interface/contract/base';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { RecordFailureEpisodes } from './failure-episodes';
import { LogsShellService } from '../../../logs/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class RecordDiagnostics {
    recordStartRequested(startTime) {
        this.pushStartRequested(startTime);
    }
    async pushStartRequested(startTime) {
        try {
            await this.logs.push({
                id: 'record_start_requested',
                level: base_LogLevel.Info,
                target: (/* inlined export .PushTarget.File */"file"),
                payload: {
                    startTime
                }
            });
        } catch  {
        // A diagnostic marker must not prevent recording or permission acquisition.
        }
    }
    setRecordingStartTime(sessionId, startTime) {
        this.recordingStartTimes.set(sessionId, startTime);
    }
    getRecordingStartTime(job) {
        return this.recordingStartTimes.get(job.sessionId) ?? job.startedAtEpochMs;
    }
    resetFailureEpisode(sessionId) {
        this.failureEpisodes.reset(sessionId);
        this.reportedFailures.delete(`${sessionId}:sync_failed`);
    }
    forgetRecording(sessionId) {
        this.recordingStartTimes.delete(sessionId);
        this.failureEpisodes.reset(sessionId);
    }
    reportOperationFailure(operation, error, startTime = Date.now(), sessionId) {
        this.reportOperationFailureInBackground(operation, error, startTime, sessionId);
    }
    async reportOperationFailureInBackground(operation, error, startTime, sessionId) {
        try {
            const payload = {
                event: 'operation_failed',
                operation,
                ...recordErrorMetadata(error)
            };
            const upload = isRecordDiagnosticIssue({}, payload) && ![
                base_InterfaceErrorCode.InvalidArgument,
                base_InterfaceErrorCode.Conflict,
                base_InterfaceErrorCode.Unsupported,
                base_InterfaceErrorCode.NotFound,
                base_InterfaceErrorCode.AuthRequired
            ].some((code)=>code === payload['errorCode']);
            const failure = upload ? this.failureEpisodes.resolve(error, startTime, sessionId) : undefined;
            if (failure) {
                payload['record_failure_id'] = failure.id;
            }
            const report = this.logs.push({
                id: 'record_operation_failed',
                // A durable job already has a more specific capture or storage reporter.
                issue: operation === 'start' && sessionId === undefined && failure?.state === 'ready' && (payload['errorCode'] === base_InterfaceErrorCode.Internal || payload['errorCode'] === base_InterfaceErrorCode.ResourceExhausted),
                level: base_LogLevel.Error,
                target: (/* inlined export .PushTarget.Sentry */"sentry"),
                payload
            });
            if (failure) {
                this.scheduleFailureUpload(payload, failure);
            }
            await report;
        } catch  {
        // Reporting must preserve the recording operation's original result.
        }
    }
    async reportFault(id, reason, issue = true) {
        try {
            await this.logs.push({
                id: `${id}: ${reason}`,
                issue,
                target: (/* inlined export .PushTarget.Sentry */"sentry"),
                level: base_LogLevel.Error,
                payload: {
                    reason
                }
            });
        } catch  {
        // Reporting must not interrupt finalization or attempt to log its own failure.
        }
    }
    hasReportedFailure(event, sessionId) {
        return this.reportedFailures.has(`${sessionId}:${event}`);
    }
    record(event, context, fields = {}) {
        this.push(event, context, fields);
    }
    async push(event, { job, run }, fields) {
        try {
            const payload = {
                event,
                job_id_hash: hashRecordDiagnosticValue(job.sessionId),
                run_id_hash: hashRecordDiagnosticValue(run.runId)
            };
            const remote = recordCapture(job, run).remote;
            if (remote) {
                payload['capture_id_hash'] = hashRecordDiagnosticValue(remote.captureId);
            }
            for (const name of NUMBER_FIELDS){
                const value = fields[name];
                if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
                    payload[name] = value;
                }
            }
            if (fields.stage !== undefined) {
                payload['stage'] = fields.stage;
            }
            Object.assign(payload, recordErrorMetadata(fields.error));
            const issue = isRecordDiagnosticIssue(fields, payload);
            // Expected or forwarded observations must not consume a later failure's Issue slot.
            const reportKey = `${job.sessionId}:${event}${issue ? '' : ':log'}`;
            const severe = [
                'record_failed',
                'processing_failed',
                'capture_failed',
                'capture_stop_failed',
                'storage_failed'
            ].includes(event);
            if (severe) {
                payload['recording'] = recordFailureSnapshot({
                    job,
                    run
                });
            }
            const report = (severe || event === 'sync_failed' && fields.issue === true && issue) && !this.reportedFailures.has(reportKey);
            if (report) {
                if (this.reportedFailures.size >= 256) {
                    this.reportedFailures.clear();
                }
                this.reportedFailures.add(reportKey);
            }
            if (fields.failureReason && Object.values(base_RecordFailureReason).includes(fields.failureReason)) {
                payload['failureReason'] = fields.failureReason;
            }
            const upload = severe && isRecordDiagnosticIssue({
                ...fields,
                issue: true
            }, payload);
            const failure = upload ? this.failureEpisodes.resolve(fields.error, this.getRecordingStartTime(job), job.sessionId) : undefined;
            if (failure) {
                payload['record_failure_id'] = failure.id;
            }
            const reporting = this.logs.push({
                id: 'record_upload',
                ...report && issue ? {
                    issue: true
                } : {},
                level: event.endsWith('failed') || event === 'segment_retry' ? base_LogLevel.Warning : base_LogLevel.Info,
                target: report || failure?.state === 'ready' ? (/* inlined export .PushTarget.Sentry */"sentry") : (/* inlined export .PushTarget.File */"file"),
                payload
            });
            if (failure) {
                this.scheduleFailureUpload(payload, failure);
            }
            await reporting;
        } catch  {
        // Diagnostics must never delay or change recording recovery, or recursively log failures.
        }
    }
    scheduleFailureUpload(payload, episode) {
        if (episode.state === 'writing') {
            episode.pendingObservation = true;
            return;
        }
        if (episode.state !== 'ready') {
            return;
        }
        episode.state = 'writing';
        episode.evidencePayload ??= payload;
        this.uploadFailureLogs(episode.evidencePayload, episode);
    }
    async uploadFailureLogs(payload, episode) {
        while(episode.fileWriteAttempts < (/* inlined export .RECORD_FAILURE_FILE_WRITE_ATTEMPTS */2)){
            episode.fileWriteAttempts += 1;
            episode.pendingObservation = false;
            try {
                // Await File independently of Sentry. State projection alone never proves evidence exists.
                await this.logs.push({
                    id: 'record_failure',
                    level: base_LogLevel.Error,
                    target: (/* inlined export .PushTarget.File */"file"),
                    payload
                });
                break;
            } catch (error) {
                this.reportUploadOutcome(payload, 'failed', undefined, 'file_write', error);
                const pending = episode.pendingObservation;
                episode.pendingObservation = false;
                if (!pending || episode.fileWriteAttempts >= (/* inlined export .RECORD_FAILURE_FILE_WRITE_ATTEMPTS */2)) {
                    episode.state = episode.fileWriteAttempts < (/* inlined export .RECORD_FAILURE_FILE_WRITE_ATTEMPTS */2) ? 'ready' : 'settled';
                    if (episode.state === 'settled') {
                        episode.evidencePayload = undefined;
                    }
                    return;
                }
            }
        }
        episode.state = 'uploading';
        episode.evidencePayload = undefined;
        episode.pendingObservation = false;
        let uploadStatus = 'failed';
        let uploadId;
        let uploadError;
        try {
            const result = await this.logs.uploadLocalInBackground({
                startTime: Math.max(0, episode.startTime - (/* inlined export .RECORD_LOG_CONTEXT_BUFFER_MS */2000))
            });
            uploadId = typeof result === 'string' && result.trim() ? result.trim() : undefined;
            uploadStatus = uploadId ? 'completed' : 'empty';
        } catch (error) {
            uploadError = error;
        }
        episode.state = 'settled';
        await this.reportUploadOutcome(payload, uploadStatus, uploadId, 'upload', uploadError);
    }
    async reportUploadOutcome(payload, uploadStatus, uploadId, operation, error) {
        try {
            const errorCode = error === undefined ? undefined : interface_error_InterfaceError(error, 'Recording diagnostics could not be uploaded.').code;
            await this.logs.push({
                id: 'record_log_uploaded',
                level: base_LogLevel.Info,
                target: (/* inlined export .PushTarget.Sentry */"sentry"),
                payload: {
                    event: payload['event'] ?? 'operation_failed',
                    record_failure_id: payload['record_failure_id'] ?? '',
                    upload_status: uploadStatus,
                    ...payload['operation'] === undefined ? {} : {
                        operation: payload['operation']
                    },
                    ...payload['errorCode'] === undefined ? {} : {
                        errorCode: payload['errorCode']
                    },
                    ...uploadId === undefined ? {} : {
                        log_upload_id: uploadId
                    },
                    ...errorCode === undefined ? {} : {
                        upload_operation: operation,
                        upload_error_code: errorCode
                    }
                }
            });
        } catch  {
        // Upload outcome telemetry must not recursively report or trigger another upload.
        }
    }
    constructor(){
        this.failureEpisodes = new RecordFailureEpisodes();
        this.recordingStartTimes = new Map();
        this.reportedFailures = new Set();
    }
}
__decorate([
    inject(LogsShellService),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], RecordDiagnostics.prototype, "logs", void 0);
RecordDiagnostics = __decorate([
    injectable()
], RecordDiagnostics);

;

export { RecordDiagnostics };
