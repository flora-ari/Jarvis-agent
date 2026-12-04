import { BACKEND_LANE_PATTERN } from './modules/configuration/consts';
import { base_RuntimeEnvironment } from '../../packages/platform-interface/contract/base';
import { DESKTOP_MAIN_APP_OPTIONS } from './consts';
import { DISABLED_PROVIDER } from './consts';
import { getFromContainer } from './utils/inject';
import { DesktopConfiguration } from './modules/configuration/index';
import { DesktopAssets } from './modules/assets/index';
import { DesktopCredentialKeyStore } from './modules/credential-key-store/index';
import { DesktopDataResetStartup } from './modules/data-reset/modules/startup/index';
import { DesktopFeatures } from './modules/features/index';
import { DesktopDemoServices } from './modules/demo-services/index';
import { DesktopLinuxDesktopIntegration } from './modules/linux-desktop-integration/index';
import { DesktopNetworkInspector } from './modules/node-network-inspection/index';
import { SelectedDesktopPlatform } from './platforms/win32/index';
import { DesktopPreflight } from './modules/preflight/index';
import { DesktopProtocolRegistration } from './modules/protocol-registration/index';
import { DesktopRemoteDebugging } from './modules/remote-debugging/index';
import { DesktopShellAdapter } from './modules/shell-adapter/index';
import { ShellShortcuts } from './modules/shell/modules/shortcuts/index';
import { DesktopSingleInstance } from './modules/single-instance/index';
import { DesktopWebRuntimeDiagnostics } from './modules/web-runtime/modules/runtime-diagnostics/index';
import { DesktopStartupDiagnostics } from './modules/startup-diagnostics/index';
import { deep_link_DESKTOP_PROTOCOL_RESTORE_ARGUMENT } from '../consts/deep-link';
import { DesktopDataResetRequest } from './modules/data-reset/modules/request/index';
import { replayClientNodeCrashUploads } from '../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/crash-upload/index';
import { ClientNodeAdapter } from '../../packages/client-node-adapter/src/adapter/index';
import { resolvePublicExecutable } from '../utils/public-executable';
import { DesktopStartupReadiness } from './modules/startup-diagnostics/readiness';
import { DesktopMemoryDiagnostics } from './modules/memory-diagnostics/index';
import { PlatformHostLogger } from './platforms/_base/modules/platform-host-transport/modules/logger/index';
import { ShellIconResource } from './modules/shell/modules/icon-resource/index';
import { DesktopShell } from './modules/shell/index';
import { waitForStartupDiagnostics } from './utils/wait-for-startup-diagnostics/index';
import { reportClientNodeBootstrapFailure } from '../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/startup-failure/bootstrap';
import { cleanupAfterFailure } from './utils/teardown/index';
import { reportWindowsInstallReady } from './modules/funnel/windows-install';
import { mergeDesktopActivationRequests } from './modules/single-instance/utils';
import { windowsUpdateTrial } from '../utils/windows-update-trial';
import { getDesktopText } from '../modules/error-page/copy';
import { DesktopStartupLifecycle } from './modules/startup-diagnostics/lifecycle';
import { DesktopAdjustAttribution } from './modules/adjust/index';
import { DesktopWebRuntime } from './modules/web-runtime/index';
import * as external_node_fs_namespaceObject from 'node:fs';
import { Container, inject, injectable } from 'inversify';
import { buildProviderModule } from '@inversifyjs/binding-decorators';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';




// Initialize networking before evaluating application dependencies.













































const readStartupTrafficLane = (runtime)=>{
    if (runtime.backendLane !== undefined) {
        return runtime.backendLane;
    }
    const environment = runtime.environmentOverride ?? runtime.buildEnvironment;
    try {
        const raw = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)(runtime.settingsPath, 'utf8'));
        if (typeof raw === 'object' && raw !== null) {
            const trafficLanes = Object.getOwnPropertyDescriptor(raw, 'trafficLanes')?.value;
            if (typeof trafficLanes === 'object' && trafficLanes !== null) {
                const persisted = Object.getOwnPropertyDescriptor(trafficLanes, environment)?.value;
                if (persisted === null) {
                    return null;
                }
                if (typeof persisted === 'string') {
                    const normalized = persisted.trim();
                    if (BACKEND_LANE_PATTERN.test(normalized)) {
                        return normalized;
                    }
                }
            }
        }
    } catch  {
    // Missing or unreadable settings before adapter startup falls back to deployment defaults.
    }
    if (environment === runtime.buildEnvironment && runtime.defaultTrafficLane !== undefined) {
        return runtime.defaultTrafficLane;
    }
    if (environment === base_RuntimeEnvironment.Staging) {
        return 'staging';
    }
    return null;
};
class DesktopMainApp {
    static async create(options) {
        const container = new Container({
            autobind: true,
            defaultScope: 'Singleton'
        });
        container.bind(DESKTOP_MAIN_APP_OPTIONS).toConstantValue(options);
        container.load(buildProviderModule());
        container.unbind(DISABLED_PROVIDER);
        const [configuration, assets, credentialKeyStore, dataReset, features, demoServices, linuxDesktopIntegration, networkInspector, platform, preflight, protocolRegistration, remoteDebugging, shellAdapter, shortcuts, singleInstance, runtimeWatcher] = getFromContainer(container, DesktopConfiguration, DesktopAssets, DesktopCredentialKeyStore, DesktopDataResetStartup, DesktopFeatures, DesktopDemoServices, DesktopLinuxDesktopIntegration, DesktopNetworkInspector, SelectedDesktopPlatform, DesktopPreflight, DesktopProtocolRegistration, DesktopRemoteDebugging, DesktopShellAdapter, ShellShortcuts, DesktopSingleInstance, DesktopWebRuntimeDiagnostics);
        const startupDiagnostics = container.get(DesktopStartupDiagnostics);
        let nodeAdapter;
        let startupLogsConfig;
        let crashReplay = Promise.resolve();
        let desktopShell;
        const diagnosticPlatform = platform;
        try {
            options.recovery?.attachLaunchAttemptId(startupDiagnostics.attemptId);
            configuration.prepare();
            if (process.argv.includes(deep_link_DESKTOP_PROTOCOL_RESTORE_ARGUMENT)) {
                if (!configuration.current.launchOptions.isDevelopment) {
                    throw new Error('Protocol restoration requires a local development launch.');
                }
                await protocolRegistration.dispose();
                options.crashMonitor?.markStartupExcluded?.('protocol_restore');
                configuration.application.quit();
                return null;
            }
            const { accountConfig, ipc } = configuration;
            if (!singleInstance.tryAcquire(()=>{
                options.crashMonitor?.markStartupExcluded?.('forwarded_or_command');
            })) {
                options.crashMonitor?.markStartupExcluded?.('forwarded_or_command');
                return null;
            }
            const resolveCrashUploadTrafficLane = ()=>{
                try {
                    if (nodeAdapter) {
                        return nodeAdapter.sei.preferences.trafficLane.value;
                    }
                } catch  {
                // Preferences may not have finished initializing yet; fall back to startup state.
                }
                try {
                    return readStartupTrafficLane(configuration.preferencesRuntime);
                } catch  {
                    return null;
                }
            };
            try {
                startupLogsConfig = {
                    ...configuration.logsConfig,
                    resolveTrafficLane: resolveCrashUploadTrafficLane,
                    startupDiagnostics
                };
                options.crashMonitor?.configure(startupLogsConfig);
            } catch  {
            // No persistence or replay without a safely selected profile and trusted configuration.
            }
            // Only offer reset after selecting a safe profile and acquiring its lock.
            // The callback keeps the actual Adapter if one is created later; resolving
            // the shortcut owner here would construct an unconfigured Adapter.
            if (options.recovery) {
                const resetRequest = container.get(DesktopDataResetRequest);
                options.recovery.attachReset(async ()=>{
                    return await resetRequest.requestReset(async ()=>{
                        await nodeAdapter?.dispose({
                            forDataReset: true
                        });
                    });
                });
            }
            // Keep disk removal synchronous in the first tick, before Chromium creates
            // its Session. Native preferences are cleared before the normal Host starts.
            startupDiagnostics.enter('data_reset');
            const resettingData = dataReset.prepare();
            if (resettingData) {
                await dataReset.clearStagedUpdate();
                await platform.resetLocalData();
            }
            startupDiagnostics.enter('network_inspection');
            const networkInspectionPrepared = await networkInspector.prepare();
            if (!networkInspectionPrepared) {
                return null;
            }
            if (resettingData) {
                dataReset.complete();
            }
            if (startupLogsConfig) {
                // The reset barrier and inspection restart must finish before any background replay.
                crashReplay = replayClientNodeCrashUploads(startupLogsConfig);
            }
            diagnosticPlatform.prepareCrashDiagnostics?.(startupDiagnostics.attemptId);
            startupDiagnostics.enter('features_prepare');
            await features.prepare(platform.featureIds);
            startupDiagnostics.enter('remote_debugging_prepare');
            remoteDebugging.prepare();
            startupDiagnostics.enter('preflight');
            preflight.run();
            let toolCatalogVersion;
            if (!configuration.current.launchOptions.isDevelopment) {
                toolCatalogVersion = assets.readToolCatalogVersion();
            }
            startupDiagnostics.enter('protocol_recover');
            await protocolRegistration.recover();
            startupDiagnostics.enter('desktop_integration');
            await linuxDesktopIntegration.prepare();
            startupDiagnostics.enter('protocol_prepare');
            await protocolRegistration.prepare();
            await demoServices.prepare(container, async ()=>{
                const snapshot = await nodeAdapter?.sei.account.getAccountSnapshot();
                return snapshot?.status === 'signed-in' ? snapshot.user.id : undefined;
            });
            const demoFetch = demoServices.current?.demoMode.fetch;
            const logsConfig = {
                ...configuration.resolveLogsConfig(Boolean(demoFetch)),
                resolveTrafficLane: resolveCrashUploadTrafficLane,
                startupDiagnostics
            };
            options.crashMonitor?.configure(logsConfig);
            startupDiagnostics.enter('native_host_start');
            const connection = await platform.start();
            startupDiagnostics.enter('adapter_create');
            nodeAdapter = ClientNodeAdapter.create(connection, ipc, {
                accountConfig,
                ...demoServices.current?.adapterOptions,
                credentialKeyStore,
                ...toolCatalogVersion ? {
                    toolCatalogVersion
                } : {},
                featureIds: features.featureIds,
                logsConfig,
                publicExecutablePath: resolvePublicExecutable(),
                reportWebReady: (surface, webContentsId)=>{
                    container.get(DesktopStartupReadiness).reportReady(surface, webContentsId);
                },
                shell: shellAdapter,
                shortcuts,
                runtimeWatcher,
                memoryDiagnostics: container.get(DesktopMemoryDiagnostics)
            });
            container.bind(ClientNodeAdapter).toConstantValue(nodeAdapter);
            container.get(PlatformHostLogger).attachLogs(nodeAdapter.sei.logs);
            container.get(ShellIconResource).attachLogs({
                pushAnonymous: nodeAdapter.reportAnonymousDiagnostic.bind(nodeAdapter)
            }, startupDiagnostics.attemptId);
            // The shortcut host is constructed before the Adapter it takes modifier-gesture
            // leases through, so the minimal public CPI is handed over here, alongside the
            // Shell Adapter attach, and before Shortcuts initialize during launch.
            shortcuts.attachCrossPlatformInterface(nodeAdapter.cpi);
            startupDiagnostics.enter('shell_attach');
            const shell = container.get(DesktopShell);
            desktopShell = shell;
            shellAdapter.attach(shell);
            const desktopApp = container.get(DesktopMainApp);
            desktopApp.crashReplay = crashReplay;
            singleInstance.bindActivation((request)=>{
                if (!options.recovery?.isBackgroundCompletion) {
                    desktopApp.activate(request);
                }
            });
            return desktopApp;
        } catch (error) {
            startupDiagnostics.fail(error);
            diagnosticPlatform.recordHostInitialization?.('initialization_failed', error);
            await waitForStartupDiagnostics(platform);
            if (!nodeAdapter && startupLogsConfig) {
                try {
                    await reportClientNodeBootstrapFailure(startupLogsConfig);
                } catch  {
                // Invalid configuration must retain its original failure.
                }
            }
            try {
                await demoServices.current?.dispose();
            } catch (cleanupError) {
                console.error('[desktop] failed to dispose demo mode', cleanupError);
            }
            await cleanupAfterFailure({
                networkInspector,
                nodeAdapter,
                platform,
                protocolRegistration,
                remoteDebugging
            });
            if (startupLogsConfig && configuration.platform === 'win32' && diagnosticPlatform.hasPendingCrashDiagnostics?.() && diagnosticPlatform.waitForCrashDiagnostics) {
                options.recovery?.attachBackgroundCompletion(async ()=>{
                    await Promise.allSettled([
                        crashReplay,
                        diagnosticPlatform.waitForCrashDiagnostics()
                    ]);
                }, ()=>desktopShell?.hideForCrashDiagnostics());
            }
            throw error;
        }
    }
    async launch() {
        try {
            this.startupDiagnostics.enter('shell_prepare');
            this.shell.prepare();
            this.startupDiagnostics.enter('shell_ready');
            await this.shell.whenReady();
            this.startupDiagnostics.enter('remote_debugging_start');
            await this.remoteDebugging.start();
            this.startupDiagnostics.enter('shell_launch');
            await this.shell.launch();
            const { preferencesRuntime: preferences } = this.configuration;
            this.startupDiagnostics.enter('adapter_launch');
            await this.nodeAdapter.launch({
                preferences
            });
            this.platform.recordHostInitialization?.('initialized');
            await this.shell.startRecordingCapsuleAccount();
            this.startupDiagnostics.enter('meeting_reminders');
            await this.shell.startMeetingReminders();
            this.startupDiagnostics.enter('attribution');
            await this.adjustAttribution.start();
            this.startupDiagnostics.enter('web_runtime');
            try {
                await this.webRuntime.start();
            } catch (error) {
                // A failed product runtime must not dispose the independent updater or its shell.
                // Failures in earlier native/adapter startup stages still follow fatal cleanup below.
                this.startupDiagnostics.fail(error);
                this.options.crashMonitor?.markStartupFailed?.('web_runtime_failed');
                this.shell.openRuntimeError(error);
                this.launched = true;
                this.activationPending = undefined;
                void this.nodeAdapter.reportLaunchCrash?.();
                return;
            }
            this.demoServices.current?.todayDemo.attachRuntime(this.webRuntime);
            this.startupDiagnostics.enter('shell_open');
            this.options.crashMonitor?.markAppGateEntered?.();
            this.startupReadiness.onReady((surface)=>this.options.crashMonitor?.markStartupReady?.(surface));
            this.startupReadiness.onReady(()=>{
                this.reportOperationFunnelReady();
            });
            this.startupLifecycle.onHiddenBeforeReady(()=>{
                if (!this.startupReadiness.isReady) {
                    this.options.crashMonitor?.markStartupExcluded?.('window_hidden_before_ready');
                }
            });
            this.startupLifecycle.onStartupPageFailed(()=>{
                if (!this.startupReadiness.isReady) {
                    this.options.crashMonitor?.markStartupFailed?.('startup_page_failed');
                    void this.showNativeStartupPageFailureDialog();
                }
            });
            this.shell.open();
            this.platform.completeCrashDiagnostics?.();
            this.launched = true;
            const pendingActivation = this.activationPending;
            if (pendingActivation) {
                this.activationPending = undefined;
                this.handleActivation(pendingActivation);
            }
            this.startupDiagnostics.enter('launched');
            await this.nodeAdapter.reportLaunchSuccess();
        } catch (error) {
            this.startupDiagnostics.fail(error);
            this.platform.recordHostInitialization?.('initialization_failed', error);
            await waitForStartupDiagnostics(this.platform);
            try {
                await this.adjustAttribution.stop();
            } catch (cleanupError) {
                console.error('[desktop] failed to stop Adjust attribution', cleanupError);
            }
            try {
                this.webRuntime.stop();
            } catch  {
                console.error('[desktop] failed to stop the Web runtime');
            }
            try {
                await this.demoServices.current?.dispose();
            } catch (cleanupError) {
                console.error('[desktop] failed to dispose demo mode', cleanupError);
            }
            await cleanupAfterFailure({
                networkInspector: this.networkInspector,
                nodeAdapter: this.nodeAdapter,
                platform: this.platform,
                protocolRegistration: this.protocolRegistration,
                remoteDebugging: this.remoteDebugging
            });
            if (this.configuration.platform === 'win32' && this.platform.hasPendingCrashDiagnostics?.() && this.platform.waitForCrashDiagnostics) {
                this.options.recovery?.attachBackgroundCompletion(async ()=>{
                    await Promise.allSettled([
                        this.crashReplay,
                        this.platform.waitForCrashDiagnostics()
                    ]);
                }, ()=>{
                    this.launched = false;
                    this.activationPending = undefined;
                    this.shell.hideForCrashDiagnostics();
                });
            }
            throw error;
        }
    }
    async reportOperationFunnelReady() {
        await Promise.allSettled([
            this.nodeAdapter.reportUpdateAppReady(),
            reportWindowsInstallReady((event)=>this.nodeAdapter.reportDesktopFunnel(event))
        ]);
    }
    activate(request = {}) {
        if (!this.launched) {
            this.activationPending = mergeDesktopActivationRequests(this.activationPending, request);
            return;
        }
        this.handleActivation(request);
    }
    handleActivation(request) {
        if (request.deepLink) {
            this.shell.openDeepLink(request.deepLink);
            return;
        }
        this.shell.open();
    }
    /**
   * When both the loading page and the local fallback error page fail (for example
   * Chromium's renderer process aborts immediately with 0x80000003), HTML cannot render.
   * Show a main-process OS dialog with a direct recovery link instead of a blank window.
   */ async showNativeStartupPageFailureDialog() {
        if (this.nativeStartupPageDialogShown || windowsUpdateTrial() || typeof external_electron_.dialog?.showMessageBox !== 'function') {
            return;
        }
        this.nativeStartupPageDialogShown = true;
        try {
            const { application, current, platform } = this.configuration;
            const locale = application.isReady?.() ? application.getLocale?.() : application.getPreferredSystemLanguages?.()?.[0];
            const isChinese = current.releaseRegion === 'cn' || (locale?.toLowerCase().startsWith('zh') ?? false);
            const baseUrl = current.releaseRegion === 'cn' ? 'https://todayai.cn/downloads' : 'https://today.ai/downloads';
            const params = new URLSearchParams({
                hint: 'startup_page_failed'
            });
            if (platform === 'win32') {
                params.set('platform', 'windows');
                params.set('arch', process.arch === 'arm64' ? 'arm64' : 'x64');
            } else if (platform === 'linux') {
                params.set('platform', 'linux');
            } else if (platform === 'darwin') {
                params.set('platform', 'macos');
            }
            const attemptId = this.startupDiagnostics.attemptId;
            if (/^[0-9a-f-]{36}$/iu.test(attemptId)) {
                params.set('ref', attemptId);
            }
            const helpUrl = `${baseUrl}?${params.toString()}`;
            const title = isChinese ? 'Today 界面组件无法启动' : 'Today could not display its startup page';
            const body = isChinese ? 'Today 的页面渲染组件在启动时异常退出，可能与安装目录权限、安全软件拦截或显卡驱动有关。\n\n建议前往官网下载最新版覆盖安装，或查看排障指引。' : 'Today’s renderer component stopped unexpectedly during startup. This is usually caused by installation folder permissions, security software blocking, or a graphics driver conflict.\n\nOpen the download & troubleshooting page to reinstall the latest version.';
            const detail = `${body}\n\n${getDesktopText('desktop.errors.diagnosticReference', locale)} ${attemptId}`;
            const openButton = isChinese ? '打开下载与帮助页' : 'Open Download & Help Page';
            const quitButton = getDesktopText('desktop.errors.quit', locale);
            const { response } = await external_electron_.dialog.showMessageBox({
                type: 'error',
                title,
                message: title,
                detail,
                buttons: [
                    openButton,
                    quitButton
                ],
                defaultId: 0,
                cancelId: 1,
                noLink: true
            });
            if (response === 0 && typeof external_electron_.shell?.openExternal === 'function') {
                await external_electron_.shell.openExternal(helpUrl);
            }
            application.quit();
        } catch  {
        // Never let a native fallback dialog error cascade into an unhandled rejection.
        }
    }
    constructor(){
        this.launched = false;
        this.nativeStartupPageDialogShown = false;
        this.crashReplay = Promise.resolve();
    }
}
__decorate([
    inject(DESKTOP_MAIN_APP_OPTIONS),
    __metadata("design:type", typeof DesktopMainAppOptions === "undefined" ? Object : DesktopMainAppOptions)
], DesktopMainApp.prototype, "options", void 0);
__decorate([
    inject(DesktopStartupDiagnostics),
    __metadata("design:type", typeof DesktopStartupDiagnostics === "undefined" ? Object : DesktopStartupDiagnostics)
], DesktopMainApp.prototype, "startupDiagnostics", void 0);
__decorate([
    inject(DesktopStartupLifecycle),
    __metadata("design:type", typeof DesktopStartupLifecycle === "undefined" ? Object : DesktopStartupLifecycle)
], DesktopMainApp.prototype, "startupLifecycle", void 0);
__decorate([
    inject(DesktopStartupReadiness),
    __metadata("design:type", typeof DesktopStartupReadiness === "undefined" ? Object : DesktopStartupReadiness)
], DesktopMainApp.prototype, "startupReadiness", void 0);
__decorate([
    inject(DesktopAdjustAttribution),
    __metadata("design:type", typeof DesktopAdjustAttribution === "undefined" ? Object : DesktopAdjustAttribution)
], DesktopMainApp.prototype, "adjustAttribution", void 0);
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopMainApp.prototype, "nodeAdapter", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopMainApp.prototype, "configuration", void 0);
__decorate([
    inject(DesktopDemoServices),
    __metadata("design:type", typeof DesktopDemoServices === "undefined" ? Object : DesktopDemoServices)
], DesktopMainApp.prototype, "demoServices", void 0);
__decorate([
    inject(DesktopNetworkInspector),
    __metadata("design:type", typeof DesktopNetworkInspector === "undefined" ? Object : DesktopNetworkInspector)
], DesktopMainApp.prototype, "networkInspector", void 0);
__decorate([
    inject(SelectedDesktopPlatform),
    __metadata("design:type", typeof IDesktopPlatform === "undefined" ? Object : IDesktopPlatform)
], DesktopMainApp.prototype, "platform", void 0);
__decorate([
    inject(DesktopRemoteDebugging),
    __metadata("design:type", typeof DesktopRemoteDebugging === "undefined" ? Object : DesktopRemoteDebugging)
], DesktopMainApp.prototype, "remoteDebugging", void 0);
__decorate([
    inject(DesktopProtocolRegistration),
    __metadata("design:type", typeof DesktopProtocolRegistration === "undefined" ? Object : DesktopProtocolRegistration)
], DesktopMainApp.prototype, "protocolRegistration", void 0);
__decorate([
    inject(DesktopShell),
    __metadata("design:type", typeof DesktopShell === "undefined" ? Object : DesktopShell)
], DesktopMainApp.prototype, "shell", void 0);
__decorate([
    inject(DesktopWebRuntime),
    __metadata("design:type", typeof DesktopWebRuntime === "undefined" ? Object : DesktopWebRuntime)
], DesktopMainApp.prototype, "webRuntime", void 0);
DesktopMainApp = __decorate([
    injectable()
], DesktopMainApp);




export { readStartupTrafficLane, DesktopMainApp };

export { DesktopStartupRecovery } from './modules/startup-recovery/index';
