import { LogsPushTarget } from '../base/logs-push-target/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { uploadClientNodeCrashDiagnostics } from '../crash-upload/index';
import { CrashUploadDeferred } from '../crash-upload/queue-type';
import { uploadClientNodeCrashLogs } from '../crash-upload/index';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { FileLogStore } from '../file-store/index';
import { FileLogsUploader } from './modules/uploader/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { PreferencesShellService } from '../../../preferences/index';
import { LogsContext } from '../context/index';
import { LogQueryWorker } from '../query-worker/index';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';
















class FileLogsPushTarget extends LogsPushTarget {
    async aggregateRemote(period, signal) {
        await this.store.flushForQuery();
        const result = await this.queryWorker.run({
            operation: 'aggregate',
            period
        }, signal);
        try {
            return result.buckets;
        } finally{
            await result.remove();
        }
    }
    async push(entry) {
        if (!this.store.append(entry)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The local log store is unavailable.');
        }
    }
    upload(onProgress, startTime, reason) {
        return this.uploader.upload({
            ...onProgress === undefined ? {} : {
                onProgress
            },
            ...startTime === undefined ? {} : {
                startTime
            },
            ...reason === undefined ? {} : {
                reason
            },
            trigger: 'local_logs_upload'
        });
    }
    uploadRestartEvidence(restartId, signal, windowsRestart) {
        return this.uploader.upload({
            trigger: 'desktop_update_returned_to_source',
            restartId,
            signal,
            windowsRestart
        });
    }
    async uploadLaunchCrash(signal, entries) {
        const trafficLane = this.readTrafficLane();
        const result = await uploadClientNodeCrashDiagnostics(this.config, entries, signal, ...trafficLane ? [
            trafficLane
        ] : []);
        if (result.upload_status === 'completed') {
            return typeof result.log_upload_id === 'string' ? result.log_upload_id : null;
        }
        throw new CrashUploadDeferred(result);
    }
    async uploadWebCrash(crashReportId, startTime) {
        await this.store.flushForQuery();
        const trafficLane = this.readTrafficLane();
        const result = await uploadClientNodeCrashLogs(this.config, {
            trigger: 'web_crash',
            environment: this.context.readEnvironment(),
            crashReportId,
            fallbackEntry: this.context.enrichAnonymous('node', {
                id: 'web_crash_upload_requested',
                level: base_LogLevel.Error,
                payload: {
                    crash_report_id: crashReportId
                }
            }),
            ...startTime === undefined ? {} : {
                startTime
            },
            ...trafficLane ? {
                trafficLane
            } : {}
        });
        if (result.upload_status === 'completed') {
            return typeof result.log_upload_id === 'string' ? result.log_upload_id : null;
        }
        throw new CrashUploadDeferred(result);
    }
    readTrafficLane() {
        try {
            return this.preferences?.trafficLane.value ?? null;
        } catch  {
            return null;
        }
    }
    uploadRemote(requestId, signal, onProgress, selection) {
        return this.uploader.upload({
            ...onProgress === undefined ? {} : {
                onProgress
            },
            remoteUploadRequestId: requestId,
            ...selection === undefined ? {} : {
                selection
            },
            signal,
            trigger: 'remote_logs_upload'
        });
    }
    async openDirectory() {
        await this.store.openDirectory();
    }
    async flushForQuery() {
        await this.store.flushForQuery();
    }
    flush() {
        this.store.flush();
    }
    dispose() {
        this.store.dispose();
    }
    constructor(...args){
        super(...args), this.target = (/* inlined export .PushTarget.File */"file");
    }
}
__decorate([
    inject(FileLogStore),
    __metadata("design:type", typeof FileLogStore === "undefined" ? Object : FileLogStore)
], FileLogsPushTarget.prototype, "store", void 0);
__decorate([
    inject(FileLogsUploader),
    __metadata("design:type", typeof FileLogsUploader === "undefined" ? Object : FileLogsUploader)
], FileLogsPushTarget.prototype, "uploader", void 0);
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], FileLogsPushTarget.prototype, "config", void 0);
__decorate([
    inject(PreferencesShellService),
    optional_optional(),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], FileLogsPushTarget.prototype, "preferences", void 0);
__decorate([
    inject(LogsContext),
    __metadata("design:type", typeof LogsContext === "undefined" ? Object : LogsContext)
], FileLogsPushTarget.prototype, "context", void 0);
__decorate([
    inject(LogQueryWorker),
    __metadata("design:type", typeof LogQueryWorker === "undefined" ? Object : LogQueryWorker)
], FileLogsPushTarget.prototype, "queryWorker", void 0);
FileLogsPushTarget = __decorate([
    injectable()
], FileLogsPushTarget);

;

export { FileLogsPushTarget };
