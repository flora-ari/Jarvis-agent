import { NODE_TELEMETRY_FAILURE_ID } from './consts';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { FileLogStore } from '../file-store/index';
import { LogsContext } from '../context/index';
import { FileLogsUploader } from '../file/modules/uploader/index';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












const UPLOAD_DEBOUNCE_MS = 1000;
const UPLOAD_COOLDOWN_MS = 5 * 60000;
const UPLOAD_TIMEOUT_MS = 30000;
const MAX_UPLOAD_ATTEMPTS = 3;
class diagnostics_NodeTelemetryDeliveryDiagnostics {
    record(destination, environment, failure) {
        if (this.lifetime.signal.aborted) {
            return;
        }
        const entry = {
            id: NODE_TELEMETRY_FAILURE_ID,
            layer: 'node',
            level: base_LogLevel.Warning,
            time: Date.now(),
            platform: this.config.platform,
            app_version: this.config.appVersion,
            runtime_environment: environment,
            payload: {
                diagnostic_id: (0,external_node_crypto_.randomUUID)(),
                stage: destination === 'sentry' ? 'sentry_transport' : 'posthog_request',
                destination,
                transport: destination === 'sentry' ? 'node_http' : 'node_fetch',
                delivery: {
                    ...failure,
                    attempts: failure.attempts.map((attempt)=>({
                            ...attempt
                        }))
                }
            }
        };
        this.store.append(entry);
        this.retain([
            entry
        ]);
        this.schedule();
    }
    dispose() {
        this.lifetime.abort();
        clearTimeout(this.timer);
        this.pending = [];
    }
    retain(entries) {
        this.pending = [
            ...this.pending,
            ...entries
        ].slice(-(/* inlined export .NODE_TELEMETRY_ARCHIVE_LIMIT */20));
    }
    schedule() {
        if (this.lifetime.signal.aborted || this.uploading || this.timer || this.pending.length === 0) {
            return;
        }
        const delay = Math.max(UPLOAD_DEBOUNCE_MS, this.nextUploadAt - Date.now());
        this.timer = setTimeout(()=>{
            this.timer = undefined;
            this.upload();
        }, delay);
        this.timer.unref();
    }
    async upload() {
        if (this.lifetime.signal.aborted) {
            return;
        }
        const environment = this.context.readEnvironment();
        const entries = this.pending.filter((entry)=>entry.runtime_environment === environment);
        // Keep other environments' diagnostics in the local log only.
        this.pending = [];
        if (entries.length === 0) {
            return;
        }
        this.uploading = true;
        this.nextUploadAt = Date.now() + UPLOAD_COOLDOWN_MS;
        let uploaded = false;
        try {
            const signal = AbortSignal.any([
                this.lifetime.signal,
                AbortSignal.timeout(UPLOAD_TIMEOUT_MS)
            ]);
            const uploadId = await this.uploader.upload({
                trigger: 'telemetry_delivery',
                telemetryEntries: entries,
                signal
            });
            uploaded = uploadId !== null;
        } catch  {
        // The independent uploader never feeds another failure into telemetry.
        } finally{
            if (uploaded) {
                this.uploadFailures = 0;
            } else if (!this.lifetime.signal.aborted) {
                this.uploadFailures += 1;
                if (this.uploadFailures < MAX_UPLOAD_ATTEMPTS) {
                    this.pending = [
                        ...entries,
                        ...this.pending
                    ].slice(-(/* inlined export .NODE_TELEMETRY_ARCHIVE_LIMIT */20));
                } else {
                    this.uploadFailures = 0;
                }
            }
            this.uploading = false;
            this.schedule();
        }
    }
    constructor(){
        this.lifetime = new AbortController();
        this.pending = [];
        this.nextUploadAt = 0;
        this.uploading = false;
        this.uploadFailures = 0;
    }
}
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], diagnostics_NodeTelemetryDeliveryDiagnostics.prototype, "config", void 0);
__decorate([
    inject(FileLogStore),
    __metadata("design:type", typeof FileLogStore === "undefined" ? Object : FileLogStore)
], diagnostics_NodeTelemetryDeliveryDiagnostics.prototype, "store", void 0);
__decorate([
    inject(LogsContext),
    __metadata("design:type", typeof LogsContext === "undefined" ? Object : LogsContext)
], diagnostics_NodeTelemetryDeliveryDiagnostics.prototype, "context", void 0);
__decorate([
    inject(FileLogsUploader),
    __metadata("design:type", typeof FileLogsUploader === "undefined" ? Object : FileLogsUploader)
], diagnostics_NodeTelemetryDeliveryDiagnostics.prototype, "uploader", void 0);
diagnostics_NodeTelemetryDeliveryDiagnostics = __decorate([
    injectable()
], diagnostics_NodeTelemetryDeliveryDiagnostics);

;

export { UPLOAD_DEBOUNCE_MS, UPLOAD_COOLDOWN_MS, UPLOAD_TIMEOUT_MS, MAX_UPLOAD_ATTEMPTS, diagnostics_NodeTelemetryDeliveryDiagnostics };
