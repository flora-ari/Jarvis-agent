import { NodeAdapterPeerManager } from '../../../platform-interface/generated/bridge/node-adapter-peer/services/manager/index';
import { ACCOUNT_CONFIG } from '../consts/identifiers';
import { CLIENT_NODE_SHELL } from '../consts/identifiers';
import { CLIENT_NODE_PUBLIC_EXECUTABLE_PATH } from '../consts/identifiers';
import { CLIENT_NODE_SOCKET_TRANSPORT } from '../consts/identifiers';
import { CLIENT_NODE_TOOL_CATALOG_VERSION } from '../consts/identifiers';
import { CLIENT_NODE_DEBUG_DEMO } from '../consts/identifiers';
import { CLIENT_NODE_DEBUG_TODAY_DEMO } from '../consts/identifiers';
import { CLIENT_NODE_DEBUG_NOTIFICATION_DEMO } from '../consts/identifiers';
import { CLIENT_NODE_LOGS_CONFIG } from '../consts/identifiers';
import { NODE_TELEMETRY_DIAGNOSTICS } from '../aspects/sei/modules/logs/modules/telemetry-delivery/consts';
import { diagnostics_NodeTelemetryDeliveryDiagnostics } from '../aspects/sei/modules/logs/modules/telemetry-delivery/diagnostics';
import { UPDATE_FUNNEL } from '../aspects/sei/modules/update/consts';
import { funnel_UpdateFunnel } from '../aspects/sei/modules/update/modules/funnel/index';
import { UPDATE_LOGS } from '../aspects/sei/modules/update/consts';
import { LogsShellService } from '../aspects/sei/modules/logs/index';
import { CLIENT_NODE_FEATURE_IDS } from '../consts/identifiers';
import { CLIENT_NODE_SHORTCUT_HOST } from '../consts/identifiers';
import { CLIENT_NODE_REPORT_WEB_READY } from '../consts/identifiers';
import { CLIENT_NODE_RUNTIME_WATCHER } from '../consts/identifiers';
import { CLIENT_NODE_MEMORY_DIAGNOSTICS } from '../consts/identifiers';
import { CLIENT_NODE_CREDENTIAL_KEY_STORE } from '../consts/identifiers';
import { CLIENT_NODE_WEB_REQUEST_CONTEXT } from '../consts/identifiers';
import { CROSS_PLATFORM_INTERFACE } from '../consts/identifiers';
import { DEBUG_CAPABLE } from '../consts/identifiers';
import { PREFERENCE_SHELL_ITEM } from '../aspects/sei/modules/preferences/consts';
import { EnvironmentPreference } from '../aspects/sei/modules/preferences/modules/environment/index';
import { TrafficLanePreference } from '../aspects/sei/modules/preferences/modules/traffic-lane/index';
import { MessageNotificationsPreference } from '../aspects/sei/modules/preferences/modules/message-notifications/index';
import { LOGS_PUSH_TARGET } from '../aspects/sei/modules/logs/consts';
import { SentryLogsPushTarget } from '../aspects/sei/modules/logs/modules/sentry/index';
import { FileLogsPushTarget } from '../aspects/sei/modules/logs/modules/file/index';
import { NATIVE_TOOLS_TELEMETRY_LOGS } from '../aspects/sei/modules/socket/modules/native-tools/modules/telemetry/consts';
import { RECORDING_SUPPORTED } from '../aspects/sei/modules/features/consts';
import { function_safe } from '../../../utils/src/function';
import { describeError } from '../base/logger/utils';
import { WebExtendedAspect } from '../aspects/wei/index';
import { NativeExtendedAspect } from '../aspects/nei/index';
import { ShellExtendedAspect } from '../aspects/sei/index';
import { FileCacheService } from '../modules/file-cache/service';
import { RPC_CALL_REPORTER } from '../decorators/rpc-call-logger/consts';
import { reporter_RpcCallReporter as RpcCallReporter } from '../decorators/rpc-call-logger/modules/reporter/index';
import { ClientUpgradePolicySync } from '../aspects/sei/modules/account/modules/client-upgrade-policy/index';
import { AccountTracer } from '../aspects/sei/modules/account/modules/tracer/index';
import { AdapterLogger } from '../base/logger/index';
import { UpdateLifecycleAnalytics } from '../aspects/sei/modules/update/modules/lifecycle-analytics/index';
import { Container, inject, injectable } from 'inversify';
import { buildProviderModule } from '@inversifyjs/binding-decorators';
import { __decorate, __metadata } from 'tslib';

































class ClientNodeAdapter {
    static create(connection, ipcMain, options) {
        const { accountConfig, credentialKeyStore, featureIds: requestedFeatureIds = [], logsConfig, publicExecutablePath = process.execPath, reportWebReady, runtimeWatcher, memoryDiagnostics, shell, shortcuts, socketTransport = {}, toolCatalogVersion, debugDemo, debugTodayDemo, debugNotificationDemo } = options;
        const debugCapable = true;
        const featureIds = requestedFeatureIds;
        const recordingSupported = featureIds.includes((/* inlined export .WellKnownFeatureId.Recording */"recording"));
        const manager = NodeAdapterPeerManager.create(connection, ipcMain, {
            debugCapable,
            resolveWebContentsSurface: (sender)=>shell.resolveSurface(sender)
        });
        const container = new Container({
            autobind: true,
            defaultScope: 'Singleton'
        });
        container.bind(NodeAdapterPeerManager).toConstantValue(manager);
        container.bind(ACCOUNT_CONFIG).toConstantValue(accountConfig);
        container.bind(CLIENT_NODE_SHELL).toConstantValue(shell);
        container.bind(CLIENT_NODE_PUBLIC_EXECUTABLE_PATH).toConstantValue(publicExecutablePath);
        container.bind(CLIENT_NODE_SOCKET_TRANSPORT).toConstantValue(socketTransport);
        if (toolCatalogVersion) {
            container.bind(CLIENT_NODE_TOOL_CATALOG_VERSION).toConstantValue(toolCatalogVersion);
        }
        if (debugDemo) {
            container.bind(CLIENT_NODE_DEBUG_DEMO).toConstantValue(debugDemo);
        }
        if (debugTodayDemo) {
            container.bind(CLIENT_NODE_DEBUG_TODAY_DEMO).toConstantValue(debugTodayDemo);
        }
        if (debugNotificationDemo) {
            container.bind(CLIENT_NODE_DEBUG_NOTIFICATION_DEMO).toConstantValue(debugNotificationDemo);
        }
        container.bind(CLIENT_NODE_LOGS_CONFIG).toConstantValue(logsConfig);
        container.bind(NODE_TELEMETRY_DIAGNOSTICS).to(diagnostics_NodeTelemetryDeliveryDiagnostics);
        container.bind(UPDATE_FUNNEL).to(funnel_UpdateFunnel);
        // Logs depend on Account, which needs Update to apply the upgrade policy.
        // Resolve Logs only when the funnel emits, after the adapter is constructed.
        container.bind(UPDATE_LOGS).toFactory((context)=>()=>context.get(LogsShellService));
        container.bind(CLIENT_NODE_FEATURE_IDS).toConstantValue(featureIds);
        container.bind(CLIENT_NODE_SHORTCUT_HOST).toConstantValue(shortcuts);
        if (reportWebReady) {
            container.bind(CLIENT_NODE_REPORT_WEB_READY).toConstantValue(reportWebReady);
        }
        if (runtimeWatcher) {
            container.bind(CLIENT_NODE_RUNTIME_WATCHER).toConstantValue(runtimeWatcher);
        }
        if (memoryDiagnostics) {
            container.bind(CLIENT_NODE_MEMORY_DIAGNOSTICS).toConstantValue(memoryDiagnostics);
        }
        if (credentialKeyStore) {
            container.bind(CLIENT_NODE_CREDENTIAL_KEY_STORE).toConstantValue(credentialKeyStore);
        }
        container.bind(CLIENT_NODE_WEB_REQUEST_CONTEXT).toConstantValue(manager.webRequestContext);
        container.bind(CROSS_PLATFORM_INTERFACE).toConstantValue(manager.cpi);
        container.bind(DEBUG_CAPABLE).toConstantValue(debugCapable);
        container.load(buildProviderModule());
        // These aliases share state with consumers that inject the concrete class.
        container.bind(PREFERENCE_SHELL_ITEM).toService(EnvironmentPreference);
        container.bind(PREFERENCE_SHELL_ITEM).toService(TrafficLanePreference);
        container.bind(PREFERENCE_SHELL_ITEM).toService(MessageNotificationsPreference);
        container.bind(LOGS_PUSH_TARGET).toService(SentryLogsPushTarget);
        container.bind(LOGS_PUSH_TARGET).toService(FileLogsPushTarget);
        container.bind(NATIVE_TOOLS_TELEMETRY_LOGS).toService(LogsShellService);
        return container.get(ClientNodeAdapter, {
            tag: {
                key: RECORDING_SUPPORTED,
                value: recordingSupported
            }
        });
    }
    get sei() {
        return this.shell;
    }
    // Shell and Adapter share this process clock. The SEI offer list retains its wire shape.
    listScheduledOfferSnapshot() {
        return this.shell.record.listScheduledOfferSnapshot();
    }
    dispose(options = {}) {
        const { forDataReset = false, forLaunchCrash = false } = options;
        if (forDataReset) {
            if (this.dataResetDisposeResult) {
                return this.dataResetDisposeResult;
            }
            const updateStop = function_safe(()=>this.shell.update.stop(true));
            const result = this.performDataResetDispose(updateStop);
            this.dataResetDisposeResult = result;
            return result;
        }
        if (this.disposeResult) {
            return this.disposeResult;
        }
        const disposeResult = this.performDispose(forLaunchCrash);
        this.disposeResult = disposeResult;
        return disposeResult;
    }
    async performDataResetDispose(updateStop) {
        try {
            await updateStop;
            try {
                await this.dispose();
            } catch  {
                this.logger.warn('data-reset', 'application owners did not finish shutdown cleanly');
            }
        } finally{
            // A timed-out native stage remains observed; a later reset can wait again.
            this.dataResetDisposeResult = undefined;
        }
    }
    async performDispose(forLaunchCrash = false) {
        if (forLaunchCrash) {
            try {
                await this.shell.logs.reportLaunchCrash();
            } catch  {
            // Reporting must not prevent cleanup or replace the original launch failure.
            }
        }
        const results = await Promise.allSettled([
            function_safe(()=>this.updateLifecycleAnalytics.stop()),
            function_safe(()=>this.clientUpgradePolicy.stop()),
            function_safe(()=>this.shell.update.stop()),
            function_safe(()=>this.shell.socket.dispose()),
            function_safe(()=>this.wei.browserViewer.dispose()),
            function_safe(()=>this.fileCache.dispose()),
            function_safe(()=>this.shell.logs.dispose()),
            function_safe(()=>this.shell.record.dispose()),
            function_safe(()=>this.shell.shortcuts.dispose()),
            function_safe(()=>this.shell.deviceConnectorSync.dispose()),
            function_safe(()=>this.shell.features.dispose())
        ]);
        const errors = [];
        for (const result of results){
            if (result.status === 'rejected') {
                errors.push(result.reason);
            }
        }
        if (errors.length === 0) {
            return;
        }
        if (errors.length === 1) {
            throw errors[0];
        }
        throw new AggregateError(errors, 'Failed to dispose the client Node adapter.');
    }
    launch(options) {
        const { preferences } = options;
        if (this.launchResult) {
            return this.launchResult;
        }
        const launchResult = this.performLaunch(preferences);
        this.launchResult = launchResult;
        return launchResult;
    }
    async reportLaunchSuccess() {
        if (!this.launchResult || this.launchSuccessReported || this.disposeResult) {
            return;
        }
        await this.launchResult;
        if (this.launchSuccessReported || this.disposeResult) {
            return;
        }
        this.launchSuccessReported = true;
        const failures = this.startupDegradations.splice(0);
        try {
            await this.shell.logs.reportLaunchSuccess();
        } catch  {
        // Telemetry delivery must not turn a successful Shell launch into a launch crash.
        }
        if (failures.length > 0) {
            try {
                await this.shell.logs.reportStartupDegraded(failures);
            } catch  {
            // Diagnostic delivery must not turn a successful application launch into a failure.
            }
        }
    }
    /** Reports structured launch failure diagnostics while keeping the adapter/updater alive. */ async reportLaunchCrash() {
        if (!this.launchResult || this.launchSuccessReported || this.disposeResult) {
            return;
        }
        try {
            await this.shell.logs.reportLaunchCrash();
        } catch  {
        // Telemetry delivery must not interfere with non-fatal startup recovery.
        }
    }
    reportDesktopFunnel(event) {
        return this.shell.logs.reportDesktopFunnel(event);
    }
    /** Main-only diagnostics; this method is not part of the renderer Shell protocol. */ reportAnonymousDiagnostic(params) {
        return this.shell.logs.pushAnonymous(params);
    }
    reportUpdateAppReady() {
        return this.shell.update.reportAppReady();
    }
    async initializeOptional(stage, initialize, disable) {
        try {
            await initialize();
        } catch (error) {
            // A failed cleanup remains fatal: never expose a half-active optional owner.
            try {
                await disable();
            } catch (cleanupError) {
                throw new AggregateError([
                    error,
                    cleanupError
                ], 'Optional startup initialization and cleanup failed.', {
                    cause: error
                });
            }
            this.startupDegradations.push({
                stage,
                error
            });
        }
    }
    async performLaunch(preferences) {
        let stage = 'preferences_configure';
        try {
            this.shell.preferences.configure(preferences);
            stage = 'update_lifecycle';
            await this.updateLifecycleAnalytics.start();
            stage = 'update_start';
            await this.initializeOptional(stage, ()=>this.shell.update.start(), async ()=>await this.shell.update.disableForLaunchFailure());
            stage = 'nei_bind';
            this.rpcCallReporter.register(this.nei, (/* inlined export .InterfaceKind.NativeExtended */"NEI"));
            this.manager.bindNEI(this.nei);
            stage = 'logs_initialize';
            await this.shell.logs.initialize();
            this.accountTracer.connect(async (params)=>await this.shell.logs.push(params), async (params)=>await this.shell.logs.pushMetrics(params));
            stage = 'shortcuts_initialize';
            await this.initializeOptional(stage, async ()=>await this.shell.shortcuts.initialize(), ()=>this.shell.shortcuts.disableForLaunchFailure());
            stage = 'account_initialize';
            await this.shell.account.initialize();
            this.initializeToolAuthorizationQuietly();
            stage = 'features_initialize';
            await this.shell.features.initialize();
            stage = 'record_initialize';
            await this.initializeOptional(stage, async ()=>await this.shell.record.initialize(), async ()=>await this.shell.record.disableForLaunchFailure());
            stage = 'socket_initialize';
            await this.shell.socket.initialize();
            this.startSocketQuietly();
            try {
                await this.shell.account.getFreshAccountSnapshot();
            } catch  {
                this.logger.warn('account.initializer', 'startup freshness reconciliation deferred');
            }
            this.shell.socket.reconcileNotificationBadge();
            // 在 Account 与 Socket Owner 之后非阻塞启动：策略缺失时它自己保持 disabled，不影响 WEI 绑定。
            this.startDeviceConnectorSyncQuietly();
            await this.fileCache.initialize();
            stage = 'wei_bind';
            this.rpcCallReporter.register(this.wei, (/* inlined export .InterfaceKind.WebExtended */"WEI"));
            this.manager.bindWEI(this.wei);
        } catch (error) {
            try {
                await this.shell.logs.reportStartupFailure(stage, error);
            } catch  {
            // The original failure remains authoritative even if the reporting owner fails.
            }
            throw error;
        }
    }
    async initializeToolAuthorizationQuietly() {
        try {
            await this.shell.tools.getAuthorization();
        } catch (error) {
            this.logger.warn('tools.authorization', `startup initialization deferred: ${describeError(error)}`);
        }
    }
    async startDeviceConnectorSyncQuietly() {
        try {
            await this.shell.deviceConnectorSync.initialize();
        } catch (error) {
            this.logger.warn('device-connector-sync', `startup deferred: ${describeError(error)}`);
        }
    }
    async startSocketQuietly() {
        try {
            await this.shell.socket.start();
        } catch (error) {
            this.logger.warn('user-socket', `startup connection deferred: ${describeError(error)}`);
        }
    }
    constructor(){
        this.startupDegradations = [];
        this.launchSuccessReported = false;
    }
}
__decorate([
    inject(NodeAdapterPeerManager),
    __metadata("design:type", typeof NodeAdapterPeerManager === "undefined" ? Object : NodeAdapterPeerManager)
], ClientNodeAdapter.prototype, "manager", void 0);
__decorate([
    inject(WebExtendedAspect),
    __metadata("design:type", typeof WebExtendedAspect === "undefined" ? Object : WebExtendedAspect)
], ClientNodeAdapter.prototype, "wei", void 0);
__decorate([
    inject(NativeExtendedAspect),
    __metadata("design:type", typeof NativeExtendedAspect === "undefined" ? Object : NativeExtendedAspect)
], ClientNodeAdapter.prototype, "nei", void 0);
__decorate([
    inject(ShellExtendedAspect),
    __metadata("design:type", typeof ShellExtendedAspect === "undefined" ? Object : ShellExtendedAspect)
], ClientNodeAdapter.prototype, "shell", void 0);
__decorate([
    inject(FileCacheService),
    __metadata("design:type", typeof FileCacheService === "undefined" ? Object : FileCacheService)
], ClientNodeAdapter.prototype, "fileCache", void 0);
__decorate([
    inject(RPC_CALL_REPORTER),
    __metadata("design:type", typeof RpcCallReporter === "undefined" ? Object : RpcCallReporter)
], ClientNodeAdapter.prototype, "rpcCallReporter", void 0);
__decorate([
    inject(ClientUpgradePolicySync),
    __metadata("design:type", typeof ClientUpgradePolicySync === "undefined" ? Object : ClientUpgradePolicySync)
], ClientNodeAdapter.prototype, "clientUpgradePolicy", void 0);
__decorate([
    inject(AccountTracer),
    __metadata("design:type", typeof AccountTracer === "undefined" ? Object : AccountTracer)
], ClientNodeAdapter.prototype, "accountTracer", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], ClientNodeAdapter.prototype, "logger", void 0);
__decorate([
    inject(UpdateLifecycleAnalytics),
    __metadata("design:type", typeof UpdateLifecycleAnalytics === "undefined" ? Object : UpdateLifecycleAnalytics)
], ClientNodeAdapter.prototype, "updateLifecycleAnalytics", void 0);
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof ICrossPlatformInterface === "undefined" ? Object : ICrossPlatformInterface)
], ClientNodeAdapter.prototype, "cpi", void 0);
ClientNodeAdapter = __decorate([
    injectable()
], ClientNodeAdapter);

;

export { ClientNodeAdapter };
