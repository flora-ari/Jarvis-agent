import { DEBUG_CLEAR_ALL_DATA_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_GET_STATE_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_TOOL_PERMISSIONS_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_DEEP_LINK_DEBUG_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_DEVTOOLS_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_CAPTURE_DEBUG_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_LOGS_DIRECTORY_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_UPLOAD_LOCAL_LOGS_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_NODE_DEVTOOLS_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_RECORD_DEBUG_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_OPEN_RECORDINGS_DIRECTORY_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_RELOAD_MAIN_WINDOW_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_SET_ENVIRONMENT_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_SET_NODE_NETWORK_INSPECTION_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_SET_FEATURE_OVERRIDE_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_RESET_FEATURE_OVERRIDES_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_SET_TRAFFIC_LANE_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_SET_STAGING_SERVICE_CHANNEL } from '../../../../../../../modules/debug-api';
import { DEBUG_TRIGGER_REQUIRED_UPDATE_CHANNEL } from '../../../../../../../modules/debug-api';
import { isAppEnvironment } from '../../../../../../../modules/debug-api';
import { toRuntimeEnvironment } from './utils';
import { parseDebugNetworkInspectionEnabled } from './utils';
import { parseDebugFeatureOverride } from './utils';
import { base_RuntimeEnvironment } from '../../../../../../../../packages/platform-interface/contract/base';
import { parseDebugTrafficLane } from './utils';
import { parseDebugStagingServiceEnabled } from './utils';
import { toAppEnvironment } from './utils';
import { toDesktopTarget } from './utils';
import { DesktopApplicationRestart } from '../../../../../application-restart/index';
import { ShellLogUploadPanel } from '../../../log-upload/index';
import { ClientNodeAdapter } from '../../../../../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { DesktopDataReset } from '../../../../../data-reset/index';
import { DesktopNetworkInspector } from '../../../../../node-network-inspection/index';
import { ShellWebContext } from '../../../web-context/index';
import { ShellDebugWindow } from '../../../debug-window/index';
import { ShellDeepLinkDebugPanel } from '../deep-link-debug/index';
import { ShellToolPermissionsPanel } from '../tool-permissions/index';
import { ShellToolsDebugPanel } from '../tools-debug/index';
import { ShellRecordDebugPanel } from '../record-debug/index';
import { ShellCaptureDebugWindow } from '../capture-debug-window/index';
import { ShellNodeDevTools } from '../node-devtools/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';






















class ShellDebugIpc {
    install() {
        const ipc = this.configuration.ipc;
        ipc.removeHandler(DEBUG_CLEAR_ALL_DATA_CHANNEL);
        ipc.removeHandler(DEBUG_GET_STATE_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_TOOL_PERMISSIONS_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_DEEP_LINK_DEBUG_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_DEVTOOLS_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_CAPTURE_DEBUG_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_LOGS_DIRECTORY_CHANNEL);
        ipc.removeHandler(DEBUG_UPLOAD_LOCAL_LOGS_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_NODE_DEVTOOLS_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_RECORD_DEBUG_CHANNEL);
        ipc.removeHandler(DEBUG_OPEN_RECORDINGS_DIRECTORY_CHANNEL);
        ipc.removeHandler(DEBUG_RELOAD_MAIN_WINDOW_CHANNEL);
        ipc.removeHandler(DEBUG_SET_ENVIRONMENT_CHANNEL);
        ipc.removeHandler(DEBUG_SET_NODE_NETWORK_INSPECTION_CHANNEL);
        ipc.removeHandler(DEBUG_SET_FEATURE_OVERRIDE_CHANNEL);
        ipc.removeHandler(DEBUG_RESET_FEATURE_OVERRIDES_CHANNEL);
        ipc.removeHandler(DEBUG_SET_TRAFFIC_LANE_CHANNEL);
        ipc.removeHandler(DEBUG_SET_STAGING_SERVICE_CHANNEL);
        ipc.removeHandler(DEBUG_TRIGGER_REQUIRED_UPDATE_CHANNEL);
        ipc.handle(DEBUG_CLEAR_ALL_DATA_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.dataReset.requestReset();
        });
        ipc.handle(DEBUG_GET_STATE_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            return await this.getState();
        });
        ipc.handle(DEBUG_OPEN_TOOL_PERMISSIONS_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.toolPermissions.show();
        });
        ipc.handle(DEBUG_OPEN_DEEP_LINK_DEBUG_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.deepLinkDebug.show();
        });
        ipc.handle(DEBUG_OPEN_DEVTOOLS_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.openMainWindowDevTools();
        });
        ipc.handle(DEBUG_OPEN_CAPTURE_DEBUG_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.captureDebug.show();
        });
        ipc.handle(DEBUG_OPEN_LOGS_DIRECTORY_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.adapter.sei.logs.openDirectory();
        });
        ipc.handle(DEBUG_UPLOAD_LOCAL_LOGS_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.logUpload.startUpload();
        });
        ipc.handle(DEBUG_OPEN_NODE_DEVTOOLS_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.nodeDevTools.show();
        });
        ipc.handle(DEBUG_OPEN_RECORD_DEBUG_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.recordDebug.show();
        });
        ipc.handle(DEBUG_OPEN_RECORDINGS_DIRECTORY_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.adapter.sei.record.openDirectory();
        });
        ipc.handle(DEBUG_RELOAD_MAIN_WINDOW_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.reloadMainWindowPage();
        });
        ipc.handle(DEBUG_SET_ENVIRONMENT_CHANNEL, async (event, value)=>{
            this.assertTrustedSender(event);
            if (!isAppEnvironment(value)) {
                throw new Error('Unsupported desktop environment');
            }
            await this.adapter.sei.preferences.environment.setValue({
                value: toRuntimeEnvironment(value)
            });
            return await this.getState();
        });
        ipc.handle(DEBUG_SET_NODE_NETWORK_INSPECTION_CHANNEL, async (event, value)=>{
            this.assertTrustedSender(event);
            const enabled = parseDebugNetworkInspectionEnabled(value);
            if (enabled === this.networkInspector.enabled) {
                return false;
            }
            if (!await this.window.confirmNodeNetworkInspectionRestart(enabled)) {
                return false;
            }
            await this.networkInspector.setEnabled(enabled);
            return true;
        });
        ipc.handle(DEBUG_SET_FEATURE_OVERRIDE_CHANNEL, async (event, value)=>{
            this.assertTrustedSender(event);
            const params = parseDebugFeatureOverride(value);
            const feature = await this.adapter.sei.features.getFeature({
                featureId: params.featureId
            });
            if (!feature.debug) {
                throw new Error('This feature does not expose a boolean debug control');
            }
            await this.adapter.sei.features.setOverrideValue(params);
            return await this.getState();
        });
        ipc.handle(DEBUG_RESET_FEATURE_OVERRIDES_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.adapter.sei.features.resetOverrides();
            return await this.getState();
        });
        ipc.handle(DEBUG_SET_TRAFFIC_LANE_CHANNEL, async (event, value)=>{
            this.assertTrustedSender(event);
            if (this.configuration.current.buildEnvironment === base_RuntimeEnvironment.Staging) {
                throw new Error('Beta service environment changes require an app restart');
            }
            const trafficLane = parseDebugTrafficLane(value);
            this.handlingTrafficLaneMutation = true;
            try {
                await this.adapter.sei.preferences.trafficLane.setValue({
                    value: trafficLane ?? undefined
                });
                await this.window.reloadMainWindow(this.webContext.current.webUrl);
                return await this.getState();
            } finally{
                this.handlingTrafficLaneMutation = false;
            }
        });
        ipc.handle(DEBUG_SET_STAGING_SERVICE_CHANNEL, async (event, value)=>{
            this.assertTrustedSender(event);
            const enabled = parseDebugStagingServiceEnabled(value);
            const { trafficLane } = this.adapter.sei.preferences;
            if (this.configuration.current.buildEnvironment !== base_RuntimeEnvironment.Staging) {
                throw new Error('The staging service switch is only available in beta packages');
            }
            if (!trafficLane.writable) {
                throw new Error('The traffic lane is configured by a launch override');
            }
            if (this.stagingServiceChangePending || enabled === (trafficLane.value === 'staging')) {
                return false;
            }
            this.stagingServiceChangePending = true;
            let restarting = false;
            try {
                if (!await this.window.confirmStagingServiceRestart()) {
                    return false;
                }
                const previousValue = trafficLane.value;
                await trafficLane.setValue({
                    value: enabled ? 'staging' : null,
                    applyOnRestart: true
                });
                try {
                    await this.applicationRestart.restart();
                } catch (error) {
                    await trafficLane.setValue({
                        value: previousValue,
                        applyOnRestart: true
                    });
                    throw error;
                }
                restarting = true;
                return true;
            } finally{
                this.stagingServiceChangePending = restarting;
            }
        });
        ipc.handle(DEBUG_TRIGGER_REQUIRED_UPDATE_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.adapter.sei.update.requestRequiredPresentation();
        });
        if (!this.quitListenerInstalled && typeof this.configuration.application?.once === 'function') {
            this.quitListenerInstalled = true;
            this.configuration.application.once('will-quit', this.handleQuit);
        }
        this.disposed = false;
        this.installPreferencesObserver();
    }
    async installPreferencesObserver() {
        const subscribe = this.adapter.sei.preferences.subscribe;
        if (typeof subscribe !== 'function') {
            return;
        }
        const generation = ++this.preferencesSubscriptionGeneration;
        const previous = this.preferencesSubscription;
        this.preferencesSubscription = undefined;
        if (previous) {
            await this.unsubscribeQuietly(previous);
        }
        try {
            const subscription = await subscribe.call(this.adapter.sei.preferences, 'changed', this.handlePreferenceChanged);
            if (this.disposed || generation !== this.preferencesSubscriptionGeneration) {
                await this.unsubscribeQuietly(subscription);
                return;
            }
            this.preferencesSubscription = subscription;
        } catch  {
        // Preference observation is best effort; direct IPC handlers still read live values.
        }
    }
    async unsubscribeQuietly(subscription) {
        try {
            await subscription.unsubscribe();
        } catch  {
        // Teardown cleanup must not throw during quit or reinstall.
        }
    }
    async syncPreferenceChange(generation, shouldReloadMainWindow) {
        try {
            // Yield a microtask so any in-flight WEI preference mutation finishes replying first.
            await Promise.resolve();
            if (this.disposed || generation !== this.laneSyncGeneration) {
                return;
            }
            if (this.window.isOpen) {
                const state = await this.getState();
                if (!this.disposed && generation === this.laneSyncGeneration) {
                    this.window.sendState?.(state);
                }
            }
            if (shouldReloadMainWindow && !this.disposed && generation === this.laneSyncGeneration) {
                await this.window.reloadMainWindow(this.webContext.current.webUrl);
            }
        } catch  {
        // A closed main or debug window during lane sync must not produce an unhandled rejection.
        }
    }
    assertTrustedSender(event) {
        if (this.window.isTrustedSender(event)) {
            return;
        }
        throw new Error('Rejected untrusted debug IPC sender');
    }
    async getState() {
        const { buildEnvironment, launchOptions, platform } = this.configuration.current;
        const { httpProxy } = launchOptions;
        const { environment: environmentPreference, trafficLane: trafficLanePreference } = this.adapter.sei.preferences;
        const { value: environmentValue, writable: canSwitchEnvironment } = environmentPreference;
        const { value: trafficLane, writable: trafficLaneWritable } = trafficLanePreference;
        const environment = toAppEnvironment(environmentValue);
        return {
            buildEnvironment: toAppEnvironment(buildEnvironment),
            canSwitchEnvironment,
            environment,
            features: await this.adapter.sei.features.listFeatures(),
            ...httpProxy ? {
                httpProxy
            } : {},
            isTrafficLaneLocked: !trafficLaneWritable,
            loginUrl: this.webContext.current.webUrl,
            deepLinkDebugAvailable: this.deepLinkDebug.available,
            captureDebugAvailable: this.captureDebug.available,
            nodeNetworkInspectionEnabled: this.networkInspector.enabled,
            recordDebugAvailable: this.recordDebug.available,
            toolsDebugAvailable: this.toolsDebug.available,
            target: toDesktopTarget(platform),
            ...trafficLane ? {
                trafficLane
            } : {},
            version: this.configuration.application.getVersion()
        };
    }
    constructor(){
        this.stagingServiceChangePending = false;
        this.handlingTrafficLaneMutation = false;
        this.laneSyncGeneration = 0;
        this.preferencesSubscriptionGeneration = 0;
        this.quitListenerInstalled = false;
        this.disposed = false;
        this.handleQuit = ()=>{
            this.disposed = true;
            this.preferencesSubscriptionGeneration += 1;
            const subscription = this.preferencesSubscription;
            this.preferencesSubscription = undefined;
            if (subscription) {
                this.unsubscribeQuietly(subscription);
            }
        };
        this.handlePreferenceChanged = (preference)=>{
            if (this.disposed || preference.id !== 'lane' && preference.id !== 'env') {
                return;
            }
            const generation = ++this.laneSyncGeneration;
            const shouldReloadMainWindow = preference.id === 'lane' && !this.handlingTrafficLaneMutation;
            this.syncPreferenceChange(generation, shouldReloadMainWindow);
        };
    }
}
__decorate([
    inject(DesktopApplicationRestart),
    __metadata("design:type", typeof DesktopApplicationRestart === "undefined" ? Object : DesktopApplicationRestart)
], ShellDebugIpc.prototype, "applicationRestart", void 0);
__decorate([
    inject(ShellLogUploadPanel),
    __metadata("design:type", typeof ShellLogUploadPanel === "undefined" ? Object : ShellLogUploadPanel)
], ShellDebugIpc.prototype, "logUpload", void 0);
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], ShellDebugIpc.prototype, "adapter", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellDebugIpc.prototype, "configuration", void 0);
__decorate([
    inject(DesktopDataReset),
    __metadata("design:type", typeof DesktopDataReset === "undefined" ? Object : DesktopDataReset)
], ShellDebugIpc.prototype, "dataReset", void 0);
__decorate([
    inject(DesktopNetworkInspector),
    __metadata("design:type", typeof DesktopNetworkInspector === "undefined" ? Object : DesktopNetworkInspector)
], ShellDebugIpc.prototype, "networkInspector", void 0);
__decorate([
    inject(ShellWebContext),
    __metadata("design:type", typeof ShellWebContext === "undefined" ? Object : ShellWebContext)
], ShellDebugIpc.prototype, "webContext", void 0);
__decorate([
    inject(ShellDebugWindow),
    __metadata("design:type", typeof ShellDebugWindow === "undefined" ? Object : ShellDebugWindow)
], ShellDebugIpc.prototype, "window", void 0);
__decorate([
    inject(ShellDeepLinkDebugPanel),
    __metadata("design:type", typeof ShellDeepLinkDebugPanel === "undefined" ? Object : ShellDeepLinkDebugPanel)
], ShellDebugIpc.prototype, "deepLinkDebug", void 0);
__decorate([
    inject(ShellToolPermissionsPanel),
    __metadata("design:type", typeof ShellToolPermissionsPanel === "undefined" ? Object : ShellToolPermissionsPanel)
], ShellDebugIpc.prototype, "toolPermissions", void 0);
__decorate([
    inject(ShellToolsDebugPanel),
    __metadata("design:type", typeof ShellToolsDebugPanel === "undefined" ? Object : ShellToolsDebugPanel)
], ShellDebugIpc.prototype, "toolsDebug", void 0);
__decorate([
    inject(ShellRecordDebugPanel),
    __metadata("design:type", typeof ShellRecordDebugPanel === "undefined" ? Object : ShellRecordDebugPanel)
], ShellDebugIpc.prototype, "recordDebug", void 0);
__decorate([
    inject(ShellCaptureDebugWindow),
    __metadata("design:type", typeof ShellCaptureDebugWindow === "undefined" ? Object : ShellCaptureDebugWindow)
], ShellDebugIpc.prototype, "captureDebug", void 0);
__decorate([
    inject(ShellNodeDevTools),
    __metadata("design:type", typeof ShellNodeDevTools === "undefined" ? Object : ShellNodeDevTools)
], ShellDebugIpc.prototype, "nodeDevTools", void 0);
ShellDebugIpc = __decorate([
    injectable()
], ShellDebugIpc);

;

export { ShellDebugIpc };
