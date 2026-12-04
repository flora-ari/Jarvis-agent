import { DESKTOP_MEMORY_RUN_ID } from '../../../sei/modules/logs/modules/runtime-diagnostics/modules/memory/consts';
import { LogsShellService } from '../../../sei/modules/logs/index';
import { CLIENT_NODE_WEB_REQUEST_CONTEXT } from '../../../../consts/identifiers';
import { logCalls } from '../../../../decorators/rpc-call-logger/index';
import { RpcLogTarget } from '../../../../decorators/rpc-call-logger/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';










class LogsWebService {
    subscribe(eventName, listener) {
        return this.shell.subscribe(eventName, listener);
    }
    push(params) {
        if (params.id === 'desktop_memory_web_counters') {
            const payload = {
                ...params.payload
            };
            delete payload.process_id;
            delete payload.web_contents_id;
            delete payload.surface;
            payload.app_run_id = DESKTOP_MEMORY_RUN_ID;
            const id = this.context?.webContentsId;
            const surface = this.context?.surface;
            if (id !== undefined && surface !== undefined) {
                payload.web_contents_id = id;
                payload.surface = surface;
                try {
                    const contents = external_electron_.webContents.fromId(id);
                    const pid = contents && !contents.isDestroyed() ? contents.getOSProcessId() : undefined;
                    if (pid !== undefined && pid > 0) {
                        payload.process_id = pid;
                    }
                } catch  {
                // Sender destruction must not prevent already collected counter logs.
                }
            }
            return this.shell.pushFrom('web', {
                ...params,
                payload
            });
        }
        return this.shell.pushFrom('web', params);
    }
    pushMetrics(params) {
        return this.shell.pushMetricsFrom('web', params);
    }
    uploadLocal(params) {
        return this.shell.uploadLocal(params);
    }
    uploadLocalInBackground(params) {
        return this.shell.uploadLocalInBackground(params);
    }
}
__decorate([
    inject(LogsShellService),
    __metadata("design:type", typeof LogsShellService === "undefined" ? Object : LogsShellService)
], LogsWebService.prototype, "shell", void 0);
__decorate([
    inject(CLIENT_NODE_WEB_REQUEST_CONTEXT),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeWebRequestContext === "undefined" ? Object : ClientNodeWebRequestContext)
], LogsWebService.prototype, "context", void 0);
LogsWebService = __decorate([
    logCalls(RpcLogTarget.Noop),
    injectable()
], LogsWebService);

;

export { LogsWebService };
