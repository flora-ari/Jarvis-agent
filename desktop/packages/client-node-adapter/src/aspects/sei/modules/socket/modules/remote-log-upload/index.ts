import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { parseClientLogUploadCommand } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { socketEventNames } from '../../../../../../../../realtime-contract/src/socket/event-names';
import { CLIENT_LOG_VERSION_COMPLETED_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { CLIENT_LOG_UPLOAD_ACCEPTED_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { CLIENT_LOG_UPLOAD_PROGRESS_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_LOG_UPLOAD_COMPLETED_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { CLIENT_LOG_QUERY_FAILED_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { CLIENT_LOG_AGGREGATE_COMPLETED_FRAME_TYPE } from '../../../../../../../../realtime-contract/src/socket/client-log-upload';
import { LogsShellService } from '../../../logs/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class RemoteLogUpload extends readonly_events_ReadonlyEvents {
    dispose() {
        this.cancelActive();
    }
    cancelActive() {
        this.terminal.clear();
        this.query?.controller.abort();
        const active = this.active;
        if (!active || active.cancelled) {
            return;
        }
        active.cancelled = true;
        active.controller.abort();
    }
    handleEventPush(message) {
        const result = parseClientLogUploadCommand(message);
        if (result.status === 'unrelated') {
            return false;
        }
        if (result.status === 'invalid') {
            this.rejectInvalid(message);
            return true;
        }
        if (result.command.event === socketEventNames.clientLog.upload.cancelledV1) {
            this.handleCancelled(result.command.requestId);
            return true;
        }
        if (result.command.event === socketEventNames.clientLog.versionRequestedV2) {
            this.emit('outbound', {
                type: CLIENT_LOG_VERSION_COMPLETED_FRAME_TYPE,
                requestId: result.command.requestId,
                version: 2
            });
            return true;
        }
        if (result.command.event === socketEventNames.clientLog.aggregateRequestedV2) {
            this.handleAggregate(result.command.requestId, result.command.period);
            return true;
        }
        this.handleRequested(result.command.requestId, result.command.event === socketEventNames.clientLog.upload.requestedV2 ? {
            ...result.command.start === undefined ? {} : {
                start: result.command.start
            },
            ...result.command.end === undefined ? {} : {
                end: result.command.end
            },
            ...result.command.limit === undefined ? {} : {
                limit: result.command.limit
            }
        } : undefined);
        return true;
    }
    handleRequested(requestId, selection) {
        if (this.terminal.has(requestId)) {
            const frame = this.terminal.get(requestId);
            if (frame) {
                this.emit('outbound', {
                    type: CLIENT_LOG_UPLOAD_ACCEPTED_FRAME_TYPE,
                    requestId
                });
                this.emit('outbound', frame);
            }
            return;
        }
        const active = this.active;
        if (active?.requestId === requestId && active.cancelled) {
            return;
        }
        this.emit('outbound', {
            type: CLIENT_LOG_UPLOAD_ACCEPTED_FRAME_TYPE,
            requestId
        });
        if (active) {
            if (active.requestId === requestId) {
                this.emit('outbound', {
                    type: CLIENT_LOG_UPLOAD_PROGRESS_FRAME_TYPE,
                    requestId,
                    progress: active.progress
                });
                return;
            }
            this.emit('outbound', {
                type: CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE,
                requestId,
                errorCode: base_InterfaceErrorCode.Conflict
            });
            return;
        }
        const next = {
            cancelled: false,
            controller: new AbortController(),
            progress: 0,
            requestId,
            ...selection === undefined ? {} : {
                selection
            }
        };
        this.active = next;
        this.run(next);
    }
    handleCancelled(requestId) {
        if (this.query?.requestId === requestId) {
            this.query.controller.abort();
        }
        if (this.active?.requestId !== requestId) {
            return;
        }
        this.active.cancelled = true;
        this.active.controller.abort();
        this.remember(requestId, null);
    }
    async run(active) {
        try {
            const logId = await this.logs.uploadRemote(active.requestId, active.controller.signal, (progress)=>{
                if (this.active !== active || active.cancelled) {
                    return;
                }
                active.progress = progress;
                this.emit('outbound', {
                    type: CLIENT_LOG_UPLOAD_PROGRESS_FRAME_TYPE,
                    requestId: active.requestId,
                    progress
                });
            }, active.selection);
            if (!this.canPublishTerminal(active)) {
                return;
            }
            const frame = {
                type: CLIENT_LOG_UPLOAD_COMPLETED_FRAME_TYPE,
                requestId: active.requestId,
                ...logId ? {
                    logId
                } : {}
            };
            this.remember(active.requestId, frame);
            this.emit('outbound', frame);
        } catch (error) {
            if (!this.canPublishTerminal(active)) {
                return;
            }
            const frame = {
                type: CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE,
                requestId: active.requestId,
                errorCode: interface_error_InterfaceError(error, 'The remote log upload failed.').code
            };
            this.remember(active.requestId, frame);
            this.emit('outbound', frame);
        } finally{
            if (this.active === active) {
                this.active = null;
            }
        }
    }
    remember(requestId, frame) {
        this.terminal.set(requestId, frame);
        if (this.terminal.size > 32) {
            this.terminal.delete(this.terminal.keys().next().value);
        }
    }
    rejectInvalid(message) {
        const payload = message.payload;
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            return;
        }
        const { requestId, event } = payload;
        if (typeof requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(requestId)) {
            return;
        }
        if (event === socketEventNames.clientLog.upload.requestedV2) {
            this.emit('outbound', {
                type: CLIENT_LOG_UPLOAD_FAILED_FRAME_TYPE,
                requestId,
                errorCode: base_InterfaceErrorCode.InvalidArgument
            });
        } else if (event === socketEventNames.clientLog.aggregateRequestedV2 || event === socketEventNames.clientLog.versionRequestedV2) {
            this.emit('outbound', {
                type: CLIENT_LOG_QUERY_FAILED_FRAME_TYPE,
                requestId,
                errorCode: base_InterfaceErrorCode.InvalidArgument
            });
        }
    }
    handleAggregate(requestId, period) {
        if (this.query?.requestId === requestId) {
            return;
        }
        if (this.query) {
            this.emit('outbound', {
                type: CLIENT_LOG_QUERY_FAILED_FRAME_TYPE,
                requestId,
                errorCode: base_InterfaceErrorCode.Conflict
            });
            return;
        }
        const query = {
            requestId,
            controller: new AbortController()
        };
        this.query = query;
        this.aggregate(query, period);
    }
    async aggregate(query, period) {
        try {
            const buckets = await this.logs.aggregateRemote(period, query.controller.signal);
            if (!query.controller.signal.aborted) {
                this.emit('outbound', {
                    type: CLIENT_LOG_AGGREGATE_COMPLETED_FRAME_TYPE,
                    requestId: query.requestId,
                    period,
                    buckets: [
                        ...buckets
                    ]
                });
            }
        } catch (error) {
            if (!query.controller.signal.aborted) {
                this.emit('outbound', {
                    type: CLIENT_LOG_QUERY_FAILED_FRAME_TYPE,
                    requestId: query.requestId,
                    errorCode: interface_error_InterfaceError(error, 'The log query failed.').code
                });
            }
        } finally{
            if (this.query === query) {
                this.query = undefined;
            }
        }
    }
    canPublishTerminal(active) {
        return this.active === active && !active.cancelled && !active.controller.signal.aborted;
    }
    constructor(...args){
        super(...args), this.active = null, this.terminal = new Map();
    }
}
__decorate([
    inject(LogsShellService),
    __metadata("design:type", typeof LogsShellService === "undefined" ? Object : LogsShellService)
], RemoteLogUpload.prototype, "logs", void 0);
RemoteLogUpload = __decorate([
    injectable()
], RemoteLogUpload);

;

export { RemoteLogUpload };
