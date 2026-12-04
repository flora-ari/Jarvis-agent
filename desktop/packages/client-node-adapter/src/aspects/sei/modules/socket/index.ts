import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { SOCKET_TOOL_CATALOG_LOG_CATEGORY } from './modules/tool-catalog-sync/consts';
import { USER_SOCKET_LOG_CATEGORY } from './consts';
import { describeError } from '../../../../base/logger/utils';
import { copySocketState } from './utils';
import { isSameUserSocketSession } from './utils';
import { normalizeRegisteredDeviceId } from './utils';
import { CANONICAL_MESSAGE_PROTOCOL_VERSION } from '../../../../../../realtime-contract/src/protocol-capabilities';
import { toUserSocketSessionIdentity } from './utils';
import { SOCKET_STARTUP_PHASE_CODES } from './modules/watchdog/diagnostics';
import { socketStartupFailureSummary } from './modules/watchdog/diagnostics';
import { base_LogLevel } from '../../../../../../platform-interface/contract/base';
import { SOCKET_WATCHDOG_RUN_ID } from './modules/watchdog/consts';
import { toSocketDiagnosticRecord } from './utils';
import { normalizeSocketMessage } from '../../../../../../realtime-contract/src/socket/normalization';
import { normalizeEventPush } from '../../../../../../realtime-contract/src/socket/normalization';
import { socketEventNames } from '../../../../../../realtime-contract/src/socket/event-names';
import { recordingOfferFromSocketMessage } from '../../../../../../realtime-contract/src/socket/recording-offer';
import { isNativeToolSocketMessage } from './modules/native-tools/utils';
import { AccountShellService } from '../account/index';
import { UserSocketClientProvider } from './modules/client/index';
import { SocketWatchdog } from './modules/watchdog/index';
import { RuntimeDiagnosticRecorder } from '../logs/modules/runtime-diagnostics/modules/recorder/index';
import { UserSocketDeviceProfile } from './modules/device-profile/index';
import { SocketNativeTools } from './modules/native-tools/index';
import { SocketToolCatalogSync } from './modules/tool-catalog-sync/index';
import { CROSS_PLATFORM_INTERFACE } from '../../../../consts/identifiers';
import { AccountSessionBarrier } from '../account-session-barrier/index';
import { PreferencesShellService } from '../preferences/index';
import { SocketNotifications } from './modules/notifications/index';
import { RemoteLogUpload } from './modules/remote-log-upload/index';
import { AdapterLogger } from '../../../../base/logger/index';
import { DebugUserSocketShellService } from '../debug/modules/user-socket/index';
import * as external_node_perf_hooks_ from 'node:perf_hooks';
import { isEqual as lodash_es_isEqual } from 'lodash-es';
import node_modules_eventemitter3 from 'eventemitter3';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
































/** 与 `scheduleToolCatalogSyncRetry` 同一口径：只有 Conflict 不会重试，是服务端的明确拒绝。 */ const isToolCatalogSyncRejected = (error)=>error instanceof interface_error_InterfaceError && error.code === base_InterfaceErrorCode.Conflict;
const TRANSIENT_STARTUP_CODES = new Set([
    base_InterfaceErrorCode.NetworkError,
    base_InterfaceErrorCode.DeadlineExceeded,
    base_InterfaceErrorCode.Unavailable
]);
class SocketShellService extends readonly_events_ReadonlyEvents {
    async subscribe(eventName, listener) {
        const subscription = await super.subscribe(eventName, listener);
        this.demanded = true;
        try {
            await this.ensureStarted();
        } catch  {}
        return subscription;
    }
    async initialize() {
        if (this.disposed) {
            return;
        }
        this.watchdog.start(()=>this.watchdogSnapshot());
        if (this.initialized) {
            return;
        }
        if (this.initialization) {
            await this.initialization;
            return;
        }
        const initialization = this.performInitialize();
        this.initialization = initialization;
        try {
            await initialization;
            this.initialized = true;
        } finally{
            if (this.initialization === initialization) {
                this.initialization = undefined;
            }
        }
    }
    async start() {
        this.demanded = true;
        await this.ensureStarted();
    }
    /**
   * Waits for the current consent snapshot to reach this connection's device registry.
   *
   * `requireServerAck: false`：本地 connector 授权是权威状态（与 mac native 一致），不依赖 socket。
   * 断线、正在重连或本轮上传失败但已排入退避重试时都直接返回——连上后的 `handleConnected`
   * 与重试 task 会把最新快照补到服务端。只有服务端明确拒绝（Conflict，不会重试）才向调用方抛出。
   */ async syncToolCatalog({ requireServerAck = true } = {}) {
        await this.start();
        if (this.state.status !== (/* inlined export .SocketStatus.Connected */"connected") || !this.state.registeredDeviceId) {
            if (!requireServerAck) {
                this.logger.info(SOCKET_TOOL_CATALOG_LOG_CATEGORY, 'local connector access confirmed while disconnected; catalog syncs once the Socket connects');
                return;
            }
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Connect to the server before confirming local connector access.');
        }
        const generation = this.generation;
        this.syncCurrentToolCatalogQuietly();
        while(this.toolCatalogSyncTask){
            await this.toolCatalogSyncTask;
        }
        const syncError = this.toolCatalogSyncError;
        if (generation !== this.generation || this.state.status !== (/* inlined export .SocketStatus.Connected */"connected") || syncError) {
            if (!requireServerAck && !isToolCatalogSyncRejected(syncError)) {
                this.logger.info(SOCKET_TOOL_CATALOG_LOG_CATEGORY, 'local connector access confirmed; catalog sync deferred to reconnect or retry');
                return;
            }
            throw interface_error_InterfaceError(syncError ?? base_InterfaceErrorCode.Unavailable, 'Local connector access has not reached the server. Please retry.');
        }
    }
    async performInitialize() {
        const notificationSubscriptions = [];
        const runtimeCleanups = [];
        let remoteLogUploadSubscription = null;
        let toolCatalogSubscription = null;
        try {
            remoteLogUploadSubscription = await this.remoteLogUpload.subscribe('outbound', (frame)=>{
                this.client?.sendClientLogUpload?.(frame);
            });
            toolCatalogSubscription = await this.subscribeToolCatalogQuietly();
            notificationSubscriptions.push(await this.notifications.subscribe('activated', (activation)=>{
                this.emit('notificationActivated', activation);
            }));
            notificationSubscriptions.push(await this.notifications.subscribe('clientStatusRequested', (inChat)=>{
                this.client?.sendClientStatus?.(inChat);
            }));
            notificationSubscriptions.push(await this.notifications.subscribe('reconnectRequested', ()=>{
                this.client?.nudgeReconnect?.();
            }));
            await this.notifications.initialize();
            runtimeCleanups.push(this.accountBarrier.onSuspended(()=>{
                this.remoteLogUpload.cancelActive();
                this.stopClient((/* inlined export .SocketStatus.Idle */"idle"), 'barrier_suspended');
            }));
            runtimeCleanups.push(this.accountBarrier.onAvailable(()=>{
                this.startOnDemand();
            }));
            runtimeCleanups.push(this.preferences.trafficLane.subscribeChanged(()=>{
                this.restartForTrafficLaneChange();
            }));
        } catch (error) {
            this.cleanupRuntimeObservers(runtimeCleanups);
            await this.unsubscribeAll(notificationSubscriptions);
            if (remoteLogUploadSubscription) {
                await remoteLogUploadSubscription.unsubscribe();
            }
            if (toolCatalogSubscription) {
                await toolCatalogSubscription.unsubscribe();
            }
            await this.remoteLogUpload.dispose();
            await this.notifications.dispose();
            throw error;
        }
        this.runtimeCleanups = runtimeCleanups;
        this.notificationSubscriptions = notificationSubscriptions;
        this.remoteLogUploadSubscription = remoteLogUploadSubscription;
        this.toolCatalogSubscription = toolCatalogSubscription;
        if (!toolCatalogSubscription) {
            this.scheduleToolCatalogSubscriptionRetry(this.toolCatalogSubscriptionGeneration);
        }
    }
    dispose() {
        this.disposed = true;
        this.cancelStartupRetry('owner_disposed');
        this.watchdog.dispose();
        this.demanded = false;
        this.remoteLogUpload.cancelActive();
        return this.performDispose();
    }
    async performDispose() {
        const initialization = this.initialization;
        if (initialization) {
            try {
                await initialization;
            } catch  {}
        }
        this.watchdog.dispose();
        this.remoteLogUpload.cancelActive();
        this.cancelToolCatalogSubscriptionRetry();
        this.toolCatalogSubscriptionGeneration += 1;
        this.toolCatalogSubscriptionRetryAttempt = 0;
        this.stopClient((/* inlined export .SocketStatus.Idle */"idle"), 'owner_disposed');
        const notificationSubscriptions = this.notificationSubscriptions;
        const runtimeCleanups = this.runtimeCleanups;
        const remoteLogUploadSubscription = this.remoteLogUploadSubscription;
        const toolCatalogSubscription = this.toolCatalogSubscription;
        this.notificationSubscriptions = [];
        this.runtimeCleanups = [];
        this.remoteLogUploadSubscription = null;
        this.toolCatalogSubscription = null;
        this.initialized = false;
        this.cleanupRuntimeObservers(runtimeCleanups);
        await this.unsubscribeAll(notificationSubscriptions);
        if (remoteLogUploadSubscription) {
            await remoteLogUploadSubscription.unsubscribe();
        }
        if (toolCatalogSubscription) {
            await toolCatalogSubscription.unsubscribe();
        }
        await this.remoteLogUpload.dispose();
        await this.notifications.dispose();
    }
    reconcileNotificationBadge() {
        this.notifications.reconcileBadge();
    }
    cleanupRuntimeObservers(cleanups) {
        for (const cleanup of [
            ...cleanups
        ].reverse()){
            try {
                cleanup();
            } catch (error) {
                this.logger.warn(USER_SOCKET_LOG_CATEGORY, `runtime cleanup failed: ${describeError(error)}`);
            }
        }
    }
    async getSocketState() {
        return copySocketState(this.state);
    }
    getRegisteredDeviceId(context) {
        if (!this.activeContext || !isSameUserSocketSession(context, this.activeContext)) {
            return null;
        }
        return normalizeRegisteredDeviceId(this.state.registeredDeviceId);
    }
    subscribeRegisteredDeviceAvailable(listener) {
        return super.subscribe('stateChange', (state)=>{
            if (!state.registeredDeviceId) {
                return;
            }
            listener();
        });
    }
    subscribeNativeToolEvents(eventName, listener, ownsExecution = true) {
        // Internal observers must not make an exited Native executor look alive.
        if (!ownsExecution) {
            return this.nativeTools.subscribe(eventName, listener);
        }
        return this.nativeTools.subscribeNative(eventName, listener);
    }
    async completeNativeToolInvocation(result) {
        await this.nativeTools.completeInvocation(result);
        this.nativeToolCompletions.emit('completed', result);
    }
    /**
   * Native 回传一次远程工具结果之后的 Node 内通知（不进 SEI 契约）。Device Connector Sync 用它把
   * agent 写日历 / 提醒的成功执行翻译成一次即时读取，不等变化通知的去抖。
   */ subscribeNativeToolInvocationCompleted(listener) {
        this.nativeToolCompletions.on('completed', listener);
        return {
            unsubscribe: async ()=>{
                this.nativeToolCompletions.off('completed', listener);
            }
        };
    }
    async forceSync() {
        this.demanded = true;
        try {
            await this.ensureStarted();
            if (!this.client) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'Socket authentication is required.');
            }
            if (this.client.nudgeReconnect) {
                this.client.nudgeReconnect({
                    resumeYielded: true
                });
            } else {
                this.client.requestResume();
            }
        } catch (error) {
            throw interface_error_InterfaceError(error);
        }
    }
    restartForTrafficLaneChange() {
        this.stopClient((/* inlined export .SocketStatus.Idle */"idle"), 'traffic_lane_changed');
        this.startOnDemand();
    }
    startOnDemand() {
        if (!this.demanded || this.disposed) {
            return;
        }
        if (this.accountBarrier.suspended) {
            return;
        }
        this.startQuietly();
    }
    async startQuietly() {
        try {
            await this.ensureStarted();
        } catch (error) {
            this.logger.warn(USER_SOCKET_LOG_CATEGORY, `background start failed: ${describeError(error)}`);
        }
    }
    async ensureStarted() {
        if (this.disposed) {
            return;
        }
        await this.initialize();
        if (this.disposed || this.accountBarrier.suspended) {
            return;
        }
        if (this.client) {
            return;
        }
        if (this.startTask) {
            await this.startTask;
            return;
        }
        const generation = this.generation;
        const scope = this.startupScope();
        this.cancelStartupRetry('new_demand', false);
        const attempt = {
            phase: 'auth_context',
            clientCreated: false,
            inFlight: true,
            attempt: this.startupRetryAttempt + 1,
            generation,
            scope
        };
        this.startupAttempt = attempt;
        const task = this.startClient(generation, attempt);
        this.startTask = task;
        try {
            await task;
        } catch (error) {
            if (!this.canStart(generation) || scope !== this.startupScope()) {
                return;
            }
            this.releaseClient();
            const interfaceError = interface_error_InterfaceError(error, 'The User Socket could not be started.');
            this.setState({
                status: (/* inlined export .SocketStatus.Failed */"failed"),
                error: interfaceError.toJSON()
            });
            this.recordStartup(attempt, 'failed', generation, interfaceError);
            if (!attempt.clientCreated && !interfaceError.terminal && interfaceError.status !== 401 && interfaceError.status !== 403 && TRANSIENT_STARTUP_CODES.has(interfaceError.code)) {
                this.scheduleStartupRetry(generation, scope, attempt, interfaceError);
            }
            throw interfaceError;
        } finally{
            attempt.inFlight = false;
            if (this.startTask === task) {
                this.startTask = null;
            }
        }
    }
    async startClient(generation, attempt) {
        this.recordStartup(attempt, 'starting', generation);
        const context = await this.account.getFreshUserSocketAuthContext();
        if (!this.canStart(generation)) {
            return;
        }
        if (!context) {
            this.cancelStartupRetry('signed_out');
            this.setState({
                status: (/* inlined export .SocketStatus.AuthRequired */"auth-required")
            });
            return;
        }
        if (!this.account.isCurrentUserSocketAuthContext(context)) {
            return;
        }
        this.authExpiresAt = context.expiresAt;
        attempt.phase = 'device_profile';
        this.recordStartup(attempt, 'starting', generation);
        const userSocketProfile = await this.deviceProfile.get();
        if (!this.canStart(generation) || !this.account.isCurrentUserSocketAuthContext(context)) {
            return;
        }
        this.startupDiagnostics.startup_application_build = userSocketProfile.applicationBuild ?? null;
        const { apiBaseUrl, clientPlatform, environment, webOrigin } = this.account.runtimeSnapshot;
        if (environment !== context.environment) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The User Socket account environment is unavailable.');
        }
        this.setState({
            status: (/* inlined export .SocketStatus.Connecting */"connecting")
        });
        const messageProtocolVersion = CANONICAL_MESSAGE_PROTOCOL_VERSION;
        if (!this.canStart(generation)) {
            return;
        }
        const config = {
            baseUrl: apiBaseUrl,
            clientPlatformHeader: clientPlatform,
            deviceId: userSocketProfile.clientMachineId,
            deviceProfile: userSocketProfile.deviceProfile,
            getAcceptLanguage: ()=>this.account.getRequestAcceptLanguage(),
            getAccessToken: (options)=>this.getAccessToken(context, generation, options),
            origin: webOrigin,
            notifacations: this.notifications.isDisplaySupported(),
            userId: context.accountId,
            ...messageProtocolVersion ? {
                messageProtocolVersion
            } : {},
            messageReactionsUnicodeVersion: (/* inlined export .MESSAGE_REACTIONS_UNICODE_VERSION */"v1"),
            ...context.trafficLane ? {
                trafficLane: context.trafficLane
            } : {}
        };
        attempt.phase = 'client_create';
        this.recordStartup(attempt, 'starting', generation);
        const client = this.clientProvider.create(config);
        attempt.clientCreated = true;
        if (!this.canStart(generation)) {
            this.destroyClient(client);
            return;
        }
        this.client = client;
        this.nativeTools.bind(client);
        this.nativeTools.handleDisconnected();
        this.activeContext = context;
        const identity = toUserSocketSessionIdentity(context);
        this.notifications.handleSessionStarted(identity);
        this.cleanup = this.bindClient(client, context, identity, generation);
        attempt.phase = 'client_start';
        this.cancelStartupRetry('client_created');
        client.start();
        attempt.inFlight = false;
        // Calling start hands connection/reconnect ownership to Classic; it is not a Connected signal.
        this.recordStartup(attempt, 'client_start_called', generation);
    }
    startupScope() {
        const session = this.account.currentUserSocketSession;
        if (!session) {
            return null;
        }
        const runtime = this.account.runtimeSnapshot;
        return JSON.stringify([
            session.accountId,
            session.environment,
            session.sessionGeneration,
            runtime.environment,
            runtime.apiBaseUrl,
            runtime.webOrigin,
            runtime.clientPlatform
        ]);
    }
    scheduleStartupRetry(generation, scope, attempt, error) {
        const skip = this.startupRetryTimer ? 'already_scheduled' : this.startupRetrySkipReason(generation, scope);
        if (skip) {
            this.recordStartupTimer('retry_skipped', generation, scope, {
                startup_retry_skipped_at: Date.now(),
                startup_retry_skip_reason: skip
            });
            return;
        }
        const delay = Math.min((/* inlined export .SOCKET_STARTUP_RETRY_MIN_MS */1000) * 2 ** Math.min(this.startupRetryAttempt, 30), (/* inlined export .SOCKET_STARTUP_RETRY_MAX_MS */30000));
        this.startupRetryAttempt += 1;
        const scheduledAt = Date.now();
        const dueAt = scheduledAt + delay;
        const scheduledMonotonic = external_node_perf_hooks_.performance.now();
        this.synchronizeStartupDiagnosticsScope();
        Object.assign(this.startupDiagnostics, {
            startup_retry_pending: true,
            startup_retry_scheduled_at: scheduledAt,
            startup_retry_due_at: dueAt,
            startup_retry_delay_ms: delay
        });
        this.startupRetryScope = scope;
        this.startupRetryGeneration = generation;
        this.startupRetryTimer = setTimeout(()=>{
            this.startupRetryTimer = null;
            this.startupRetryScope = null;
            this.startupRetryGeneration = null;
            const firedAt = Date.now();
            this.recordStartupTimer('retry_fired', generation, scope, {
                startup_retry_pending: false,
                startup_retry_fired_at: firedAt,
                startup_retry_fired_due_at: dueAt,
                startup_retry_lateness_ms: Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - scheduledMonotonic - delay))
            });
            const reason = this.startupRetrySkipReason(generation, scope);
            if (reason) {
                this.startupRetryAttempt = 0;
                this.recordStartupTimer('retry_skipped', generation, scope, {
                    startup_retry_skipped_at: firedAt,
                    startup_retry_skip_reason: reason
                });
                return;
            }
            this.startQuietly();
        }, delay);
        this.startupRetryTimer.unref();
        this.recordStartup(attempt, 'retry_scheduled', generation, error);
    }
    startupRetrySkipReason(generation, scope) {
        if (this.disposed) {
            return 'owner_disposed';
        }
        if (!scope) {
            return 'signed_out';
        }
        if (!this.demanded) {
            return 'not_demanded';
        }
        if (this.client) {
            return 'client_present';
        }
        if (this.accountBarrier.suspended) {
            return 'barrier_suspended';
        }
        if (generation !== this.generation) {
            return 'generation_changed';
        }
        if (scope !== this.startupScope()) {
            return 'scope_changed';
        }
        return null;
    }
    cancelStartupRetry(reason, resetAttempt = true) {
        if (this.startupRetryTimer) {
            const scope = this.startupRetryScope;
            const generation = this.startupRetryGeneration ?? this.generation;
            clearTimeout(this.startupRetryTimer);
            this.startupRetryTimer = null;
            this.startupRetryScope = null;
            this.startupRetryGeneration = null;
            this.recordStartupTimer('retry_cancelled', generation, scope, {
                startup_retry_pending: false,
                startup_retry_cancelled_at: Date.now(),
                startup_retry_cancel_reason: scope !== this.startupScope() ? 'scope_changed' : reason
            });
        }
        if (resetAttempt) {
            this.startupRetryAttempt = 0;
        }
    }
    recordStartup(attempt, result, generation, error) {
        if (this.disposed || generation !== this.generation || attempt.scope !== this.startupScope() || this.startupAttempt !== attempt) {
            return;
        }
        this.synchronizeStartupDiagnosticsScope();
        const now = Date.now();
        if (this.startupDiagnostics.startup_phase !== attempt.phase || this.startupPhaseAttempt !== attempt) {
            this.startupDiagnostics.startup_phase_since = now;
            this.startupPhaseAttempt = attempt;
            this.startupPhaseSinceMonotonic = external_node_perf_hooks_.performance.now();
        }
        Object.assign(this.startupDiagnostics, {
            startup_phase: attempt.phase,
            startup_phase_code: SOCKET_STARTUP_PHASE_CODES[attempt.phase],
            startup_result: result,
            startup_attempt: attempt.attempt,
            startup_generation: generation
        });
        if (result === 'failed' && error) {
            Object.assign(this.startupDiagnostics, {
                startup_last_failure_phase: attempt.phase,
                startup_last_failure_phase_code: SOCKET_STARTUP_PHASE_CODES[attempt.phase],
                startup_last_failure_code: error.code,
                startup_last_failure_http_status: error.status !== undefined && Number.isSafeInteger(error.status) && error.status >= 100 && error.status <= 599 ? error.status : null,
                startup_last_failure_terminal: error.terminal,
                startup_last_failure_at: now,
                ...socketStartupFailureSummary(error)
            });
        }
        if (result === 'client_start_called') {
            this.startupDiagnostics.startup_client_start_called_at = now;
        }
        this.emitStartupDiagnostic(error ? base_LogLevel.Warning : base_LogLevel.Info);
    }
    synchronizeStartupDiagnosticsScope() {
        const scope = this.startupScope();
        if (scope !== this.startupDiagnosticsScope) {
            this.startupDiagnosticsScope = scope;
            this.startupDiagnostics = {};
            this.startupPhaseAttempt = null;
            this.startupPhaseSinceMonotonic = null;
        }
    }
    startupDiagnosticsSnapshot() {
        this.synchronizeStartupDiagnosticsScope();
        if (Object.keys(this.startupDiagnostics).length === 0 && !this.initialized && !this.initialization && !this.startTask && !this.demanded) {
            return undefined;
        }
        return Object.freeze({
            ...this.startupDiagnostics,
            startup_initialized: this.initialized,
            startup_initialization_pending: this.initialization !== undefined,
            startup_start_task_pending: !this.disposed && this.startTask !== null,
            startup_retry_pending: !this.disposed && this.startupRetryTimer !== null && this.startupRetryGeneration === this.generation && this.startupRetryScope === this.startupDiagnosticsScope,
            startup_phase_age_ms: this.startupPhaseSinceMonotonic === null ? null : Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.startupPhaseSinceMonotonic)),
            startup_in_flight: !this.disposed && this.startupAttempt?.inFlight === true && this.startupAttempt.generation === this.generation && this.startupAttempt.scope === this.startupDiagnosticsScope
        });
    }
    recordStartupTimer(result, generation, scope, extra) {
        this.synchronizeStartupDiagnosticsScope();
        const current = generation === this.generation && scope === this.startupDiagnosticsScope;
        if (current && (!this.disposed || result === 'retry_cancelled')) {
            Object.assign(this.startupDiagnostics, {
                startup_result: result,
                startup_generation: generation,
                ...extra
            });
            this.emitStartupDiagnostic(base_LogLevel.Info);
            return;
        }
        // A stale timer can explain a skipped attempt locally without contaminating the next scope.
        if (!this.disposed) {
            this.emitStartupDiagnostic(base_LogLevel.Info, {
                startup_result: result,
                startup_generation: generation,
                ...extra
            });
        }
    }
    emitStartupDiagnostic(level, payload = this.startupDiagnosticsSnapshot()) {
        this.diagnostics.record({
            id: 'desktop_socket_startup',
            layer: 'node',
            level,
            payload: {
                run_id: SOCKET_WATCHDOG_RUN_ID,
                pid: process.pid,
                ...payload
            }
        });
    }
    async getAccessToken(context, generation, options) {
        if (!this.isActiveSession(context, generation)) {
            return null;
        }
        const fresh = await this.account.getFreshUserSocketAuthContext(options);
        if (!fresh || !isSameUserSocketSession(context, fresh)) {
            return null;
        }
        if (!this.isActiveSession(context, generation)) {
            return null;
        }
        this.notifications.rememberAccessToken(fresh.accessToken, toUserSocketSessionIdentity(fresh));
        this.authExpiresAt = fresh.expiresAt;
        return fresh.accessToken;
    }
    bindClient(client, context, identity, generation) {
        const handleDebug = (event)=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            this.debugUserSocket.record(event);
            this.watchdog.observe(event);
            const diagnostic = toSocketDiagnosticRecord(event);
            if (diagnostic) {
                this.emit('diagnostic', diagnostic);
            }
            if (event.socketStatus !== 'error') {
                return;
            }
            if (event.type === 'socket.parse_error') {
                return;
            }
            this.setState({
                status: (/* inlined export .SocketStatus.Failed */"failed"),
                error: interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'Socket connection failed.').toJSON()
            });
        };
        const handleMessage = (message)=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            this.routeNativeToolMessage(message);
            const normalized = normalizeSocketMessage(message);
            if (normalized) {
                this.emit('receive', normalized);
            }
        };
        const handleEventPush = (message)=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            if (this.remoteLogUpload.handleEventPush(message)) {
                return;
            }
            this.notifications.handleEventPush(message, identity);
            const normalized = normalizeEventPush(message);
            if (normalized?.type === socketEventNames.notification.deliver && !recordingOfferFromSocketMessage(normalized, identity.accountId)) {
                return;
            }
            if (normalized) {
                this.emit('receive', normalized);
            }
        };
        const handleConnected = (messageProtocolVersion)=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            this.nativeTools.handleConnected();
            const registeredDeviceId = normalizeRegisteredDeviceId(client.registeredDeviceId);
            if (!registeredDeviceId && client.registeredDeviceId) {
                this.logger.warn(USER_SOCKET_LOG_CATEGORY, 'registration returned an unexpected device id; continuing the Socket without exposing it');
            }
            this.setState({
                status: (/* inlined export .SocketStatus.Connected */"connected"),
                messageProtocolVersion,
                ...registeredDeviceId ? {
                    registeredDeviceId
                } : {}
            });
            this.notifications.handleConnected({
                identity,
                registeredDeviceId
            });
            this.cancelToolCatalogSyncRetry();
            this.toolCatalogSyncRetryAttempt = 0;
            this.toolCatalogSync.invalidate();
            this.syncCurrentToolCatalogQuietly();
        };
        const handleWillReconnect = ()=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            this.nativeTools.handleDisconnected();
            this.toolCatalogSyncRequested = false;
            this.toolCatalogSync.invalidate();
            this.cancelToolCatalogSyncRetry();
            this.toolCatalogSyncRetryAttempt = 0;
            this.notifications.handleDisconnected();
            const registeredDeviceId = normalizeRegisteredDeviceId(this.state.registeredDeviceId);
            this.setState({
                status: (/* inlined export .SocketStatus.Reconnecting */"reconnecting"),
                ...registeredDeviceId ? {
                    registeredDeviceId
                } : {}
            });
        };
        const handleUnauthorized = ()=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            this.remoteLogUpload.cancelActive();
            this.stopClient((/* inlined export .SocketStatus.AuthRequired */"auth-required"), 'unauthorized');
            this.invalidateRejectedCredentials(context);
        };
        const handleNotifyTap = (detail)=>{
            if (!this.isActiveClient(client, context, generation)) {
                return;
            }
            this.emit('notificationActivated', detail);
        };
        client.on('debug', handleDebug);
        client.on('message', handleMessage);
        client.on('eventPush', handleEventPush);
        client.on('connected', handleConnected);
        client.on('willReconnect', handleWillReconnect);
        client.on('unauthorized', handleUnauthorized);
        client.on('notifyTap', handleNotifyTap);
        return ()=>{
            client.destroy();
        };
    }
    stopClient(nextState, reason = 'session_stopped') {
        this.cancelStartupRetry(reason);
        this.watchdog.reset();
        this.generation += 1;
        this.startTask = null;
        this.releaseClient();
        if (typeof nextState === 'string') {
            this.setState({
                status: nextState
            });
            return;
        }
        this.setState(nextState);
    }
    releaseClient() {
        const cleanup = this.cleanup;
        const client = this.client;
        this.cleanup = null;
        this.client = null;
        this.activeContext = null;
        this.authExpiresAt = null;
        this.toolCatalogSyncRequested = false;
        this.toolCatalogSync.invalidate();
        this.cancelToolCatalogSyncRetry();
        this.toolCatalogSyncRetryAttempt = 0;
        if (client) {
            this.nativeTools.unbind(client);
        }
        this.notifications.handleDisconnected();
        if (!cleanup) {
            return;
        }
        try {
            cleanup();
        } catch (error) {
            this.logger.warn(USER_SOCKET_LOG_CATEGORY, `client cleanup failed: ${describeError(error)}`);
        }
    }
    destroyClient(client) {
        try {
            client.destroy();
        } catch (error) {
            this.logger.warn(USER_SOCKET_LOG_CATEGORY, `obsolete client cleanup failed: ${describeError(error)}`);
        }
    }
    routeNativeToolMessage(message) {
        if (!isNativeToolSocketMessage(message)) {
            return;
        }
        this.routeNativeToolMessageQuietly(message);
    }
    async routeNativeToolMessageQuietly(message) {
        try {
            await this.nativeTools.route(message);
        } catch (error) {
            this.logger.warn(USER_SOCKET_LOG_CATEGORY, `Native tool request rejected: ${describeError(error)}`);
        }
    }
    async invalidateRejectedCredentials(context) {
        try {
            await this.account.invalidateRejectedUserSocketSession(context);
        } catch (error) {
            this.logger.warn(USER_SOCKET_LOG_CATEGORY, `rejected Socket credentials could not clear the account: ${describeError(error)}`);
        }
    }
    syncCurrentToolCatalogQuietly() {
        this.toolCatalogSyncRequested = true;
        if (this.toolCatalogSyncTask) {
            return;
        }
        const task = this.runToolCatalogSyncLoop();
        this.toolCatalogSyncTask = task;
        this.watchToolCatalogSync(task);
    }
    async runToolCatalogSyncLoop() {
        while(this.toolCatalogSyncRequested){
            this.toolCatalogSyncRequested = false;
            await this.syncCurrentToolCatalogOnceQuietly();
        }
    }
    async watchToolCatalogSync(task) {
        try {
            await task;
        } catch (error) {
            this.logger.warn(SOCKET_TOOL_CATALOG_LOG_CATEGORY, `catalog sync loop stopped unexpectedly: ${describeError(error)}`);
        } finally{
            if (this.toolCatalogSyncTask === task) {
                this.toolCatalogSyncTask = null;
            }
            if (this.toolCatalogSyncRequested) {
                this.syncCurrentToolCatalogQuietly();
            }
        }
    }
    async syncCurrentToolCatalogOnceQuietly() {
        // This pass replaces any scheduled retry; the old timer must not queue another pass mid-sync.
        this.cancelToolCatalogSyncRetry();
        this.toolCatalogSyncError = interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The tool catalog connection changed.');
        const client = this.client;
        const context = this.activeContext;
        const generation = this.generation;
        const registeredDeviceId = normalizeRegisteredDeviceId(this.state.registeredDeviceId);
        if (this.state.status !== (/* inlined export .SocketStatus.Connected */"connected") || !client || !context || !registeredDeviceId) {
            return;
        }
        try {
            const preparationStartedAt = Date.now();
            const profile = await this.deviceProfile.get();
            if (!this.isActiveClient(client, context, generation) || this.state.status !== (/* inlined export .SocketStatus.Connected */"connected") || normalizeRegisteredDeviceId(this.state.registeredDeviceId) !== registeredDeviceId) {
                return;
            }
            const { apiBaseUrl, clientPlatform } = this.account.runtimeSnapshot;
            await this.toolCatalogSync.sync({
                accountId: context.accountId,
                environment: context.environment,
                sessionGeneration: context.sessionGeneration,
                getAccessToken: (options)=>this.getAccessToken(context, generation, options),
                preparationStartedAt,
                apiBaseUrl,
                appVersion: profile.deviceProfile.version,
                clientPlatform,
                deviceId: registeredDeviceId,
                signal: AbortSignal.timeout((/* inlined export .SOCKET_TOOL_CATALOG_SYNC_TIMEOUT_MS */15000)),
                ...context.trafficLane ? {
                    trafficLane: context.trafficLane
                } : {}
            });
            this.cancelToolCatalogSyncRetry();
            this.toolCatalogSyncRetryAttempt = 0;
            this.toolCatalogSyncError = null;
        } catch (error) {
            this.toolCatalogSyncError = error;
            this.logger.warn(SOCKET_TOOL_CATALOG_LOG_CATEGORY, `catalog sync deferred without interrupting the Socket: ${describeError(error)}`);
            if (!(error instanceof interface_error_InterfaceError) || error.code !== base_InterfaceErrorCode.Conflict) {
                this.scheduleToolCatalogSyncRetry(client, context, generation);
            }
        }
    }
    async subscribeToolCatalogQuietly() {
        const subscriptions = [];
        let observing = true;
        const sync = ()=>{
            if (!observing) {
                return;
            }
            this.syncCurrentToolCatalogQuietly();
        };
        const syncPermissions = ()=>{
            if (!observing) {
                return;
            }
            this.toolCatalogSync.invalidate();
            this.syncCurrentToolCatalogQuietly();
        };
        try {
            subscriptions.push(await this.cpi.tools.subscribe('catalogChanged', sync));
            // Permission changes may leave the public tool catalog unchanged.
            subscriptions.push(await this.cpi.permissions.subscribe('changed', syncPermissions));
            return {
                unsubscribe: async ()=>{
                    observing = false;
                    await this.unsubscribeAll(subscriptions);
                }
            };
        } catch (error) {
            observing = false;
            await this.unsubscribeAll(subscriptions);
            this.logger.warn(SOCKET_TOOL_CATALOG_LOG_CATEGORY, `catalog or permission change observation unavailable; continuing the Socket: ${describeError(error)}`);
            return null;
        }
    }
    scheduleToolCatalogSubscriptionRetry(generation) {
        if (this.toolCatalogSubscriptionRetryTimer || generation !== this.toolCatalogSubscriptionGeneration) {
            return;
        }
        const delay = this.getToolCatalogRetryDelay(this.toolCatalogSubscriptionRetryAttempt);
        this.toolCatalogSubscriptionRetryAttempt += 1;
        this.toolCatalogSubscriptionRetryTimer = setTimeout(()=>{
            this.toolCatalogSubscriptionRetryTimer = null;
            this.retryToolCatalogSubscriptionQuietly(generation);
        }, delay);
        this.toolCatalogSubscriptionRetryTimer.unref();
    }
    async retryToolCatalogSubscriptionQuietly(generation) {
        if (!this.initialized || this.toolCatalogSubscription || generation !== this.toolCatalogSubscriptionGeneration) {
            return;
        }
        const subscription = await this.subscribeToolCatalogQuietly();
        if (!subscription) {
            this.scheduleToolCatalogSubscriptionRetry(generation);
            return;
        }
        if (!this.initialized || generation !== this.toolCatalogSubscriptionGeneration) {
            try {
                await subscription.unsubscribe();
            } catch (error) {
                this.logger.warn(SOCKET_TOOL_CATALOG_LOG_CATEGORY, `obsolete catalog observer cleanup failed: ${describeError(error)}`);
            }
            return;
        }
        this.toolCatalogSubscription = subscription;
        this.toolCatalogSubscriptionRetryAttempt = 0;
        this.toolCatalogSync.invalidate();
        this.syncCurrentToolCatalogQuietly();
    }
    cancelToolCatalogSubscriptionRetry() {
        if (!this.toolCatalogSubscriptionRetryTimer) {
            return;
        }
        clearTimeout(this.toolCatalogSubscriptionRetryTimer);
        this.toolCatalogSubscriptionRetryTimer = null;
    }
    scheduleToolCatalogSyncRetry(client, context, generation) {
        if (this.toolCatalogSyncRetryTimer || this.state.status !== (/* inlined export .SocketStatus.Connected */"connected") || !this.isActiveClient(client, context, generation)) {
            return;
        }
        const delay = this.getToolCatalogRetryDelay(this.toolCatalogSyncRetryAttempt);
        this.toolCatalogSyncRetryAttempt += 1;
        this.toolCatalogSyncRetryTimer = setTimeout(()=>{
            this.toolCatalogSyncRetryTimer = null;
            if (this.state.status !== (/* inlined export .SocketStatus.Connected */"connected") || !this.isActiveClient(client, context, generation)) {
                return;
            }
            this.syncCurrentToolCatalogQuietly();
        }, delay);
        this.toolCatalogSyncRetryTimer.unref();
    }
    cancelToolCatalogSyncRetry() {
        if (!this.toolCatalogSyncRetryTimer) {
            return;
        }
        clearTimeout(this.toolCatalogSyncRetryTimer);
        this.toolCatalogSyncRetryTimer = null;
    }
    getToolCatalogRetryDelay(attempt) {
        const exponent = Math.min(attempt, 30);
        return Math.min((/* inlined export .SOCKET_TOOL_CATALOG_RETRY_MIN_MS */1000) * 2 ** exponent, (/* inlined export .SOCKET_TOOL_CATALOG_RETRY_MAX_MS */30000));
    }
    isActiveClient(client, context, generation) {
        if (this.client !== client) {
            return false;
        }
        return this.isActiveSession(context, generation);
    }
    isActiveSession(context, generation) {
        if (!this.canStart(generation) || !this.activeContext) {
            return false;
        }
        if (!this.account.isCurrentUserSocketAuthContext(context)) {
            return false;
        }
        return isSameUserSocketSession(context, this.activeContext);
    }
    canStart(generation) {
        return !this.disposed && generation === this.generation && !this.accountBarrier.suspended;
    }
    setState(state) {
        if (lodash_es_isEqual(this.state, state)) {
            return;
        }
        const next = copySocketState(state);
        this.state = next;
        this.watchdog.refresh();
        this.emit('stateChange', next);
    }
    watchdogSnapshot() {
        const session = this.account.currentUserSocketSession;
        let trafficLane = null;
        try {
            trafficLane = this.preferences.trafficLane.value;
        } catch  {
            trafficLane = null;
        }
        return {
            scope: session ? `${session.environment}:${session.accountId}:${session.sessionGeneration}` : null,
            apiBaseUrl: this.account.runtimeSnapshot.apiBaseUrl,
            trafficLane,
            signedIn: session !== null,
            demanded: this.demanded,
            accountSuspended: this.accountBarrier.suspended,
            clientPresent: this.client !== null,
            activeContext: this.activeContext !== null,
            sessionGeneration: session?.sessionGeneration ?? null,
            tokenExpiresAt: this.authExpiresAt,
            registeredDeviceId: this.state.registeredDeviceId ?? null,
            errorCode: this.state.error?.code ?? null,
            status: this.state.status,
            startupDiagnostics: this.startupDiagnosticsSnapshot()
        };
    }
    async unsubscribeAll(subscriptions) {
        for (const subscription of [
            ...subscriptions
        ].reverse()){
            try {
                await subscription.unsubscribe();
            } catch (error) {
                this.logger.warn(USER_SOCKET_LOG_CATEGORY, `subscription cleanup failed: ${describeError(error)}`);
            }
        }
    }
    constructor(...args){
        super(...args), this.nativeToolCompletions = new node_modules_eventemitter3(), this.authExpiresAt = null, this.state = {
            status: (/* inlined export .SocketStatus.Idle */"idle")
        }, this.client = null, this.activeContext = null, this.cleanup = null, this.startTask = null, this.startupRetryTimer = null, this.startupRetryScope = null, this.startupRetryGeneration = null, this.startupRetryAttempt = 0, this.startupAttempt = null, this.startupDiagnostics = {}, this.startupPhaseAttempt = null, this.startupPhaseSinceMonotonic = null, this.disposed = false, this.initialized = false, this.notificationSubscriptions = [], this.remoteLogUploadSubscription = null, this.toolCatalogSubscription = null, this.toolCatalogSubscriptionGeneration = 0, this.toolCatalogSubscriptionRetryAttempt = 0, this.toolCatalogSubscriptionRetryTimer = null, this.toolCatalogSyncRequested = false, this.toolCatalogSyncRetryAttempt = 0, this.toolCatalogSyncRetryTimer = null, this.toolCatalogSyncTask = null, this.toolCatalogSyncError = null, this.runtimeCleanups = [], this.demanded = false, this.generation = 0;
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], SocketShellService.prototype, "account", void 0);
__decorate([
    inject(UserSocketClientProvider),
    __metadata("design:type", typeof UserSocketClientProvider === "undefined" ? Object : UserSocketClientProvider)
], SocketShellService.prototype, "clientProvider", void 0);
__decorate([
    inject(SocketWatchdog),
    __metadata("design:type", typeof SocketWatchdog === "undefined" ? Object : SocketWatchdog)
], SocketShellService.prototype, "watchdog", void 0);
__decorate([
    inject(RuntimeDiagnosticRecorder),
    __metadata("design:type", typeof RuntimeDiagnosticRecorder === "undefined" ? Object : RuntimeDiagnosticRecorder)
], SocketShellService.prototype, "diagnostics", void 0);
__decorate([
    inject(UserSocketDeviceProfile),
    __metadata("design:type", typeof UserSocketDeviceProfile === "undefined" ? Object : UserSocketDeviceProfile)
], SocketShellService.prototype, "deviceProfile", void 0);
__decorate([
    inject(SocketNativeTools),
    __metadata("design:type", typeof SocketNativeTools === "undefined" ? Object : SocketNativeTools)
], SocketShellService.prototype, "nativeTools", void 0);
__decorate([
    inject(SocketToolCatalogSync),
    __metadata("design:type", typeof SocketToolCatalogSync === "undefined" ? Object : SocketToolCatalogSync)
], SocketShellService.prototype, "toolCatalogSync", void 0);
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], SocketShellService.prototype, "cpi", void 0);
__decorate([
    inject(AccountSessionBarrier),
    __metadata("design:type", typeof AccountSessionBarrier === "undefined" ? Object : AccountSessionBarrier)
], SocketShellService.prototype, "accountBarrier", void 0);
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], SocketShellService.prototype, "preferences", void 0);
__decorate([
    inject(SocketNotifications),
    __metadata("design:type", typeof SocketNotifications === "undefined" ? Object : SocketNotifications)
], SocketShellService.prototype, "notifications", void 0);
__decorate([
    inject(RemoteLogUpload),
    __metadata("design:type", typeof RemoteLogUpload === "undefined" ? Object : RemoteLogUpload)
], SocketShellService.prototype, "remoteLogUpload", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], SocketShellService.prototype, "logger", void 0);
__decorate([
    inject(DebugUserSocketShellService),
    __metadata("design:type", typeof DebugUserSocketShellService === "undefined" ? Object : DebugUserSocketShellService)
], SocketShellService.prototype, "debugUserSocket", void 0);
SocketShellService = __decorate([
    injectable()
], SocketShellService);

;

export { isToolCatalogSyncRejected, TRANSIENT_STARTUP_CODES, SocketShellService };
