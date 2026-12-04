import { readonly_events_ReadonlyEvents } from '../../../../../../base/readonly-events/index';
import { toNativeToolInvocationRequest } from './utils';
import { toNativeToolInvocationCancellation } from './utils';
import { toNativeToolPendingInvocationResultsRequest } from './utils';
import { toNativeToolInvocationResultAcknowledgement } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { extractToolParent } from '../../../logs/modules/tool-invocation-diagnostics/identity';
import { ToolAuthorizationService } from '../../../tool-authorization/index';
import { SocketNativeToolsTelemetry } from './modules/telemetry/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











const PROGRESS_INTERVAL_MS = 15000;
const DEFAULT_TIMEOUT_MS = 30000;
const MAX_TIMEOUT_MS = 300000;
const RESULT_MARGIN_MS = 1000;
const FILE_SCOPE_DENIAL_MESSAGE = 'A path argument is outside the file directories this device has authorized, or could not be ' + 'resolved inside them. A folder that contains an unauthorized folder (for example the home ' + 'directory, which contains Desktop, Documents and Downloads) cannot be listed or searched as a ' + 'whole; use a more specific path inside an authorized directory.';
class SocketNativeTools extends readonly_events_ReadonlyEvents {
    bind(client) {
        for (const [invocationId, invocation] of this.invocations){
            try {
                this.authorization.assertCurrentScope(invocation.scope);
            } catch  {
                this.recordTrackedOutcome(invocation, {
                    invocationId,
                    success: false,
                    error: {
                        code: 'CANCELLED',
                        message: 'Account scope changed.'
                    }
                });
                this.stopInvocation(invocationId);
                this.invocations.delete(invocationId);
            }
        }
        this.client = client;
    }
    handleDisconnected() {
        this.connected = false;
        for (const running of this.running.values()){
            clearInterval(running.progress);
            running.progress = undefined;
        }
    }
    handleConnected() {
        this.connected = true;
        for (const [invocationId, running] of this.running){
            this.sendProgress(invocationId);
            if (this.running.has(invocationId) && running.accepted && !this.invocations.get(invocationId)?.completed) {
                this.startProgress(invocationId, running);
            }
        }
    }
    unbind(client) {
        if (this.client === client) {
            this.client = null;
            for (const invocationId of this.running.keys()){
                const invocation = this.invocations.get(invocationId);
                this.recordTrackedOutcome(invocation, {
                    invocationId,
                    success: false,
                    error: {
                        code: 'CANCELLED',
                        message: 'Socket session ended.'
                    }
                });
                this.stopInvocation(invocationId);
                this.emit('invocationCancelled', {
                    invocationId,
                    reason: 'Socket session ended.'
                });
            }
            this.invocations.clear();
        }
    }
    async route(message) {
        switch(message['type']){
            case 'invocation.request':
                {
                    const receivedAt = Date.now();
                    const invocationId = typeof message['invocationId'] === 'string' ? message['invocationId'].trim() : '';
                    if (!invocationId) {
                        return false;
                    }
                    const request = toNativeToolInvocationRequest(message);
                    if (!request) {
                        const invalidResult = {
                            error: {
                                code: 'INVALID_ARGS',
                                message: 'The remote tool invocation payload is invalid.'
                            },
                            invocationId,
                            success: false
                        };
                        this.recordUntrackedOutcome({
                            invocationId,
                            capabilityId: typeof message['capabilityId'] === 'string' ? message['capabilityId'] : '',
                            budgetMs: 0,
                            receivedAt,
                            result: invalidResult
                        });
                        this.client?.sendInvocationResult?.(invalidResult);
                        return false;
                    }
                    const client = this.client;
                    const scope = this.authorization.currentScope;
                    const previous = this.invocations.get(invocationId);
                    const budgetMs = Math.min(MAX_TIMEOUT_MS, Math.max(0, request.timeoutMs ?? DEFAULT_TIMEOUT_MS));
                    const deadlineAt = receivedAt + budgetMs - Math.min(RESULT_MARGIN_MS, budgetMs / 10);
                    // Track receipt before asynchronous authorization so cancellation and the
                    // deadline also cover permission checks. Progress starts only after delivery.
                    if (!previous && scope) {
                        const inflightTotal = this.running.size + 1;
                        const inflightSameParent = this.countInflightForParent(request.capabilityId) + 1;
                        const trackedTelemetry = {
                            receivedAt,
                            budgetMs,
                            inflightTotal,
                            inflightSameParent
                        };
                        this.invocations.set(invocationId, {
                            request,
                            scope,
                            authorizing: true,
                            telemetry: trackedTelemetry
                        });
                        const running = {
                            accepted: false,
                            receivedAt,
                            deadlineAt,
                            timeout: setTimeout(()=>{
                                this.finishOnDeadline(invocationId);
                            }, Math.max(0, deadlineAt - Date.now()))
                        };
                        running.timeout.unref?.();
                        this.running.set(invocationId, running);
                    }
                    const receipt = this.invocations.get(invocationId);
                    if (previous?.authorizing || previous && previous.request.capabilityId !== request.capabilityId) {
                        return false;
                    }
                    let authorizedArguments;
                    if (previous) {
                        if (await this.authorization.isInvocationAuthorized(previous.request.capabilityId, previous.request.arguments)) {
                            authorizedArguments = previous.request.arguments;
                        }
                    } else {
                        authorizedArguments = await this.authorization.authorizeRemoteInvocationArguments(request.capabilityId, request.arguments, invocationId);
                    }
                    if (client !== this.client || this.invocations.get(invocationId) !== receipt) {
                        return false;
                    }
                    const tracked = this.invocations.get(invocationId);
                    if (tracked?.terminalResult) {
                        return false;
                    }
                    const authFinishedAt = Date.now();
                    if (tracked?.telemetry && tracked.telemetry.authFinishedAt === undefined) {
                        tracked.telemetry.authFinishedAt = authFinishedAt;
                    }
                    const debugDenial = this.getDebugDenial(request.capabilityId, {
                        source: 'remote',
                        input: authorizedArguments ?? request.arguments,
                        invocationId
                    });
                    if (authorizedArguments === undefined || !scope || debugDenial) {
                        const deniedResult = {
                            invocationId: request.invocationId,
                            success: false,
                            error: debugDenial ?? this.getRemoteDenial(request.capabilityId)
                        };
                        if (tracked?.telemetry) {
                            this.recordTrackedOutcome(tracked, deniedResult, authFinishedAt);
                        } else if (!previous) {
                            this.recordUntrackedOutcome({
                                invocationId: request.invocationId,
                                capabilityId: request.capabilityId,
                                budgetMs,
                                receivedAt,
                                authFinishedAt,
                                completedAt: authFinishedAt,
                                result: deniedResult
                            });
                        }
                        this.stopInvocation(invocationId);
                        if (!previous) {
                            this.invocations.delete(invocationId);
                        }
                        client?.sendInvocationResult?.(deniedResult);
                        return false;
                    }
                    const running = this.running.get(invocationId);
                    const remainingMs = Math.floor((running?.deadlineAt ?? deadlineAt) - Date.now());
                    if (running && remainingMs <= 0) {
                        this.finishOnDeadline(invocationId);
                        return false;
                    }
                    const nativeRequest = {
                        ...request,
                        arguments: authorizedArguments,
                        ...request.timeoutMs !== undefined ? {
                            timeoutMs: Math.max(1, remainingMs)
                        } : {}
                    };
                    if (!previous) {
                        this.invocations.set(invocationId, {
                            request: nativeRequest,
                            scope,
                            ...tracked?.telemetry === undefined ? {} : {
                                telemetry: tracked.telemetry
                            }
                        });
                    }
                    const current = this.invocations.get(invocationId);
                    if (this.executorCount === 0 || !this.emit('invocationRequested', previous?.request ?? nativeRequest)) {
                        const unavailableResult = {
                            error: {
                                code: 'EXECUTION_ERROR',
                                message: 'The Native tool executor is unavailable.'
                            },
                            invocationId,
                            success: false
                        };
                        this.recordTrackedOutcome(current, unavailableResult);
                        this.stopInvocation(invocationId);
                        this.invocations.delete(invocationId);
                        this.client?.sendInvocationResult?.(unavailableResult);
                        return false;
                    }
                    if (current?.telemetry && current.telemetry.dispatchedAt === undefined) {
                        current.telemetry.dispatchedAt = Date.now();
                    }
                    this.client?.sendInvocationAck?.(invocationId);
                    if (running && this.running.has(invocationId) && !this.invocations.get(invocationId)?.completed) {
                        running.accepted = true;
                        this.startProgress(invocationId, running);
                    }
                    return true;
                }
            case 'invocation.cancel':
                {
                    const cancellation = toNativeToolInvocationCancellation(message);
                    if (!cancellation) {
                        return false;
                    }
                    this.finishLocally(cancellation.invocationId, 'CANCELLED', cancellation.reason ?? 'Tool invocation cancelled.', false);
                    return this.emit('invocationCancelled', cancellation);
                }
            case 'cloud.pending_invocations':
                {
                    const request = toNativeToolPendingInvocationResultsRequest(message);
                    if (!request) {
                        return false;
                    }
                    const client = this.client;
                    const scope = this.authorization.currentScope;
                    const allowedInvocations = [];
                    for (const pending of request.invocations){
                        let tracked = this.invocations.get(pending.invocationId);
                        if (tracked) {
                            try {
                                this.authorization.assertCurrentScope(tracked.scope);
                            } catch  {
                                tracked = undefined;
                            }
                        }
                        const input = tracked?.request.arguments ?? {};
                        const allowed = scope && await this.authorization.isInvocationAuthorized(pending.capabilityId, input);
                        if (client !== this.client) {
                            return false;
                        }
                        const debugDenial = this.getDebugDenial(pending.capabilityId);
                        if (!allowed || !scope || debugDenial) {
                            client?.sendInvocationResult?.({
                                invocationId: pending.invocationId,
                                success: false,
                                error: debugDenial ?? {
                                    code: 'CAPABILITY_DISABLED',
                                    message: 'Local connector replay is outside the current consent.'
                                }
                            });
                            continue;
                        }
                        if (!tracked) {
                            this.invocations.set(pending.invocationId, {
                                request: {
                                    ...pending,
                                    arguments: input
                                },
                                scope
                            });
                        }
                        allowedInvocations.push(pending);
                    }
                    // A later asynchronous check can outlive an earlier entry's debug permission decision.
                    const currentInvocations = allowedInvocations.filter((pending)=>{
                        let allowed = false;
                        let debugDenial;
                        try {
                            this.authorization.assertCurrentScope(scope);
                            allowed = this.authorization.isAuthorized(pending.capabilityId);
                            debugDenial = this.getDebugDenial(pending.capabilityId);
                        } catch  {}
                        if (allowed && !debugDenial) {
                            return true;
                        }
                        client?.sendInvocationResult?.({
                            invocationId: pending.invocationId,
                            success: false,
                            error: debugDenial ?? {
                                code: 'CAPABILITY_DISABLED',
                                message: 'Local connector replay is outside the current consent.'
                            }
                        });
                        return false;
                    });
                    if (!this.emit('pendingInvocationResultsRequested', {
                        invocations: currentInvocations
                    })) {
                        return false;
                    }
                    return true;
                }
            case 'cloud.result_ack':
                {
                    const acknowledgement = toNativeToolInvocationResultAcknowledgement(message);
                    if (!acknowledgement) {
                        return false;
                    }
                    this.stopInvocation(acknowledgement.invocationId);
                    this.invocations.delete(acknowledgement.invocationId);
                    return this.emit('invocationResultAcknowledged', acknowledgement);
                }
            default:
                return false;
        }
    }
    async completeInvocation(result) {
        if (result.success && result.error !== undefined || !result.success && !result.error) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The remote tool invocation result is inconsistent.');
        }
        const client = this.client;
        const invocation = this.invocations.get(result.invocationId);
        const running = this.running.get(result.invocationId);
        // Timers can be delayed by sleep or a busy event loop. Check the absolute
        // deadline before accepting a completion even when its timer has not fired.
        if (running && Date.now() >= running.deadlineAt) {
            this.finishOnDeadline(result.invocationId);
            return;
        }
        const completedAt = Date.now();
        if (invocation?.telemetry && invocation.telemetry.completedAt === undefined) {
            invocation.telemetry.completedAt = completedAt;
        }
        clearInterval(running?.progress);
        if (invocation) {
            invocation.completed = true;
        }
        let outgoing = invocation?.terminalResult ?? result;
        let allowed = false;
        let debugDenial;
        if (invocation) {
            try {
                this.authorization.assertCurrentScope(invocation.scope);
                allowed = await this.authorization.isInvocationAuthorized(invocation.request.capabilityId, invocation.request.arguments);
                this.authorization.assertCurrentScope(invocation.scope);
                debugDenial = this.getDebugDenial(invocation.request.capabilityId);
            } catch  {}
        }
        if (running && Date.now() >= running.deadlineAt && !invocation?.terminalResult) {
            this.finishOnDeadline(result.invocationId);
            return;
        }
        this.stopInvocation(result.invocationId);
        outgoing = invocation?.terminalResult ?? result;
        if (!allowed || debugDenial) {
            outgoing = {
                invocationId: result.invocationId,
                success: false,
                error: debugDenial ?? {
                    code: 'CAPABILITY_DISABLED',
                    message: 'The user revoked access to this local connector.'
                }
            };
        }
        if (client !== this.client || !client?.sendInvocationResult?.(outgoing)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The unified Socket is unavailable for the remote tool result.');
        }
        this.recordTrackedOutcome(invocation, outgoing, completedAt);
    }
    async subscribeNative(eventName, listener) {
        const subscription = await this.subscribe(eventName, listener);
        let subscribed = true;
        if (eventName === 'invocationRequested') {
            this.executorCount += 1;
        }
        return {
            unsubscribe: async ()=>{
                if (!subscribed) {
                    return;
                }
                subscribed = false;
                await subscription.unsubscribe();
                if (eventName === 'invocationRequested') {
                    this.executorCount -= 1;
                }
                if (eventName === 'invocationRequested' && this.executorCount === 0) {
                    for (const invocationId of this.running.keys()){
                        this.finishLocally(invocationId, 'EXECUTION_ERROR', 'The Native tool executor exited.');
                    }
                }
            }
        };
    }
    startProgress(invocationId, running) {
        clearInterval(running.progress);
        if (!this.connected) {
            return;
        }
        running.progress = setInterval(()=>this.sendProgress(invocationId), PROGRESS_INTERVAL_MS);
        running.progress.unref?.();
    }
    sendProgress(invocationId) {
        const running = this.running.get(invocationId);
        const invocation = this.invocations.get(invocationId);
        if (!running || !running.accepted || !invocation || invocation.completed || !this.connected) {
            return;
        }
        if (Date.now() >= running.deadlineAt) {
            this.finishOnDeadline(invocationId);
            return;
        }
        try {
            this.authorization.assertCurrentScope(invocation.scope);
            if (!this.authorization.isAuthorized(invocation.request.capabilityId)) {
                throw new Error('Connector permission revoked.');
            }
        } catch  {
            this.finishLocally(invocationId, 'CAPABILITY_DISABLED', 'Local connector access was revoked.');
            return;
        }
        this.client?.sendInvocationProgress?.(invocationId);
    }
    stopInvocation(invocationId) {
        const running = this.running.get(invocationId);
        if (!running) {
            return;
        }
        clearTimeout(running.timeout);
        clearInterval(running.progress);
        this.running.delete(invocationId);
    }
    /**
   * Ends an invocation whose absolute deadline passed in this process. The
   * details say which layer gave up and whether Native had accepted the
   * request, so the caller can tell "never started" from "still running".
   */ finishOnDeadline(invocationId) {
        const running = this.running.get(invocationId);
        let details;
        if (running) {
            details = {
                timeoutLayer: 'node_deadline',
                budgetMs: Math.round(running.deadlineAt - running.receivedAt),
                elapsedMs: Math.round(Date.now() - running.receivedAt),
                nativeAccepted: running.accepted
            };
        }
        this.finishLocally(invocationId, 'TIMEOUT', 'Tool execution deadline exceeded.', true, details);
    }
    finishLocally(invocationId, code, message, cancelNative = true, details) {
        const invocation = this.invocations.get(invocationId);
        const running = this.running.has(invocationId);
        this.stopInvocation(invocationId);
        if (!invocation || invocation.completed && !running || invocation.terminalResult) {
            return;
        }
        invocation.terminalResult = {
            invocationId,
            success: false,
            error: {
                code,
                message,
                ...details === undefined ? {} : {
                    details
                }
            }
        };
        invocation.completed = true;
        this.recordTrackedOutcome(invocation, invocation.terminalResult);
        if (cancelNative) {
            this.emit('invocationCancelled', {
                invocationId,
                reason: message
            });
        }
        try {
            // This locally generated failure carries no tool data and must not wait
            // on the same authorization I/O that may have exhausted the deadline.
            this.authorization.assertCurrentScope(invocation.scope);
            this.client?.sendInvocationResult?.(invocation.terminalResult);
        } catch  {
        // A disconnected server still enforces its own absolute deadline. Keep the
        // terminal evidence so a late Native completion cannot become a success.
        }
    }
    countInflightForParent(capabilityId) {
        const targetParent = extractToolParent(capabilityId);
        let count = 0;
        for (const runningId of this.running.keys()){
            const runningInvocation = this.invocations.get(runningId);
            if (runningInvocation !== undefined && extractToolParent(runningInvocation.request.capabilityId) === targetParent) {
                count += 1;
            }
        }
        return count;
    }
    recordTrackedOutcome(invocation, result, completedAt = Date.now()) {
        const tracked = invocation?.telemetry;
        if (!invocation || !tracked || tracked.recorded) {
            return;
        }
        tracked.recorded = true;
        const settledAt = tracked.completedAt ?? completedAt;
        const totalMs = Math.max(0, settledAt - tracked.receivedAt);
        const authMs = tracked.authFinishedAt === undefined ? undefined : Math.max(0, tracked.authFinishedAt - tracked.receivedAt);
        const nativeMs = tracked.dispatchedAt === undefined ? undefined : Math.max(0, settledAt - tracked.dispatchedAt);
        this.telemetry.observe({
            invocationId: invocation.request.invocationId,
            capabilityId: invocation.request.capabilityId,
            budgetMs: tracked.budgetMs,
            totalMs,
            ...authMs === undefined ? {} : {
                authMs
            },
            ...nativeMs === undefined ? {} : {
                nativeMs
            },
            inflightTotal: tracked.inflightTotal,
            inflightSameParent: tracked.inflightSameParent,
            result
        });
    }
    recordUntrackedOutcome(input) {
        const settledAt = input.completedAt ?? Date.now();
        const totalMs = Math.max(0, settledAt - input.receivedAt);
        const authMs = input.authFinishedAt === undefined ? undefined : Math.max(0, input.authFinishedAt - input.receivedAt);
        this.telemetry.observe({
            invocationId: input.invocationId,
            capabilityId: input.capabilityId,
            budgetMs: input.budgetMs,
            totalMs,
            ...authMs === undefined ? {} : {
                authMs
            },
            inflightTotal: Math.max(1, this.running.size + 1),
            inflightSameParent: Math.max(1, this.countInflightForParent(input.capabilityId) + 1),
            result: input.result
        });
    }
    /**
   * 连接器本身已授权、只是文件路径参数越出授权目录时，返回参数错误：
   * 服务端会把它当作可修正的参数问题交给 Agent 换路径，而不是让用户去改权限
   * （TOD-5282：列 `~` 被拒后被误报为“未允许本地连接器”）。
   */ getRemoteDenial(toolId) {
        if (this.authorization.isFileScopeArgumentDenial(toolId)) {
            return {
                code: 'INVALID_CAPABILITY_ARGS',
                message: FILE_SCOPE_DENIAL_MESSAGE,
                details: {
                    errors: [
                        FILE_SCOPE_DENIAL_MESSAGE
                    ]
                }
            };
        }
        return {
            code: 'CAPABILITY_DISABLED',
            message: 'The user has not allowed this local connector.'
        };
    }
    getDebugDenial(toolId, context) {
        try {
            this.authorization.assertDebugInvocationAllowed(toolId, context);
            return undefined;
        } catch (error) {
            const failure = interface_error_InterfaceError(error);
            if (failure.code !== base_InterfaceErrorCode.PermissionRequired && failure.code !== base_InterfaceErrorCode.PermissionDenied) {
                throw error;
            }
            return {
                code: failure.code,
                message: failure.message,
                details: {
                    permissionId: failure.permissionId ?? `debug.tool.${toolId}`
                }
            };
        }
    }
    constructor(...args){
        super(...args), this.invocations = new Map(), this.running = new Map(), this.connected = true, this.executorCount = 0, this.client = null;
    }
}
__decorate([
    inject(ToolAuthorizationService),
    __metadata("design:type", typeof ToolAuthorizationService === "undefined" ? Object : ToolAuthorizationService)
], SocketNativeTools.prototype, "authorization", void 0);
__decorate([
    inject(SocketNativeToolsTelemetry),
    __metadata("design:type", typeof SocketNativeToolsTelemetry === "undefined" ? Object : SocketNativeToolsTelemetry)
], SocketNativeTools.prototype, "telemetry", void 0);
SocketNativeTools = __decorate([
    injectable()
], SocketNativeTools);

;

export { PROGRESS_INTERVAL_MS, DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS, RESULT_MARGIN_MS, FILE_SCOPE_DENIAL_MESSAGE, SocketNativeTools };
