import { DESKTOP_LOCAL_RUNTIME } from '../../../consts/local-runtime';
import { localProfileName } from '../../../consts/local-mode.mjs';
import { base_RuntimeEnvironment } from '../../../../packages/platform-interface/contract/base';
import { account_ACCOUNT_CONFIG } from '../../../consts/account';
import { resolveLinuxDesktopFileName } from './utils';
import { resolveLinuxProtocolDesktopFileName } from './utils';
import { resolveClientNodeLogsConfig } from './utils';
import { resolveSupportedDesktopPlatform } from '../../../consts/device';
import { parseDesktopLaunchOptions } from './utils';
import { resolveBuildEnvironment } from './utils';
import { resolvePackagedLogIdentity } from './utils';
import { resolveDesktopReleaseRegion } from './utils';
import { resolveDesktopDisabledChromiumFeatures } from './utils';
import { resolveDefaultLinuxPasswordStore } from './utils';
import { GLOBAL_SHORTCUTS_PORTAL_FEATURES } from './consts';
import { resolveApplicationName } from './utils';
import { resolveUserDataDirectoryName } from './utils';
import { desktopProfileExists } from './profile';
import { prepareMacOSSharedProfile } from './profile';
import { PRODUCT_IDENTITIES } from './consts';
import { DESKTOP_MAIN_APP_OPTIONS } from '../../consts';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class DesktopConfiguration {
    get localMode() {
        return DESKTOP_LOCAL_RUNTIME;
    }
    get accountConfig() {
        const { environmentOverride, localWebOrigin } = this.current.launchOptions;
        if (localWebOrigin) {
            const environment = environmentOverride ?? base_RuntimeEnvironment.Development;
            return {
                ...account_ACCOUNT_CONFIG,
                [environment]: {
                    ...account_ACCOUNT_CONFIG[environment],
                    webSessionMirrorOrigin: localWebOrigin
                }
            };
        }
        return account_ACCOUNT_CONFIG;
    }
    get application() {
        return this.options.application;
    }
    get current() {
        if (this.value) {
            return this.value;
        }
        return this.prepare();
    }
    get environment() {
        return this.options.environment ?? process.env;
    }
    get ipc() {
        return this.options.ipc;
    }
    get isCanary() {
        return this.current.isCanary;
    }
    get linuxDesktopFileName() {
        const { buildEnvironment, launchOptions, releaseRegion } = this.current;
        return resolveLinuxDesktopFileName(buildEnvironment, launchOptions, releaseRegion);
    }
    get linuxProtocolDesktopFileName() {
        const { buildEnvironment, launchOptions, releaseRegion } = this.current;
        return resolveLinuxProtocolDesktopFileName(buildEnvironment, launchOptions, releaseRegion);
    }
    get linuxPasswordStore() {
        if (this.platform !== 'linux' || !this.application.commandLine.hasSwitch('password-store')) {
            return undefined;
        }
        return this.application.commandLine.getSwitchValue('password-store');
    }
    get logsConfig() {
        return this.resolveLogsConfig(false);
    }
    resolveLogsConfig(demoActive) {
        const { buildEnvironment, launchOptions, platform, releaseRegion } = this.current;
        const resolved = {
            ...resolveClientNodeLogsConfig({
                demoActive,
                appVersion: this.application.getVersion(),
                buildEnvironment,
                environment: this.environment,
                environmentOverride: launchOptions.environmentOverride ?? buildEnvironment,
                logs: this.options.logs,
                platform,
                releaseRegion,
                userDataPath: this.application.getPath('userData')
            }),
            ...this.packagedLogIdentity,
            updateRestartUserData: this.application.getPath('userData'),
            ...platform === 'darwin' ? {
                macUpdateArchivePaths: {
                    userData: this.application.getPath('userData'),
                    executable: process.execPath,
                    home: this.application.getPath('home')
                }
            } : {},
            crashUploadEndpoints: {
                [base_RuntimeEnvironment.Development]: account_ACCOUNT_CONFIG[base_RuntimeEnvironment.Development].apiBaseUrl,
                [base_RuntimeEnvironment.Staging]: account_ACCOUNT_CONFIG[base_RuntimeEnvironment.Staging].apiBaseUrl,
                [base_RuntimeEnvironment.Production]: account_ACCOUNT_CONFIG[base_RuntimeEnvironment.Production].apiBaseUrl
            }
        };
        if (DESKTOP_LOCAL_RUNTIME.enabled) {
            delete resolved.postHog;
            delete resolved.postHogShadow;
            delete resolved.sentry;
        }
        return resolved;
    }
    get preferencesRuntime() {
        const { buildEnvironment, launchOptions, releaseRegion, settingsPath } = this.current;
        const { backendLane, environmentOverride } = launchOptions;
        return {
            application: this.application,
            ...backendLane ? {
                backendLane
            } : {},
            buildEnvironment,
            ...buildEnvironment === base_RuntimeEnvironment.Staging ? {
                defaultTrafficLane: releaseRegion === 'cn' ? null : 'staging'
            } : {},
            environmentOverride: environmentOverride ?? buildEnvironment,
            settingsPath
        };
    }
    get platform() {
        return this.current.platform;
    }
    get resourcesPath() {
        return this.options.resourcesPath ?? process.resourcesPath;
    }
    markProfileReset() {
        this.value = {
            ...this.current,
            profileExists: false
        };
    }
    prepare() {
        if (this.value) {
            return this.value;
        }
        const application = this.application;
        const { lane, platform: configuredPlatform } = this.options;
        const metadata = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)((0,external_node_path_.join)(application.getAppPath(), 'package.json'), 'utf8'));
        const platform = resolveSupportedDesktopPlatform(configuredPlatform ?? process.platform);
        const launchOptions = parseDesktopLaunchOptions(process.argv, this.environment, application.isPackaged, lane, platform);
        const { httpProxy, isDevelopment } = launchOptions;
        if (DESKTOP_LOCAL_RUNTIME.enabled && (isDevelopment || launchOptions.environmentOverride && launchOptions.environmentOverride !== base_RuntimeEnvironment.Production)) {
            throw new Error('The local Desktop runtime requires the packaged prod environment.');
        }
        let buildEnvironment = resolveBuildEnvironment(metadata);
        const isCanary = application.isPackaged && buildEnvironment === base_RuntimeEnvironment.Development;
        if (isDevelopment) {
            buildEnvironment = base_RuntimeEnvironment.Development;
        }
        this.packagedLogIdentity = resolvePackagedLogIdentity(metadata);
        const applicationBuild = this.packagedLogIdentity.desktopBuild ?? application.getVersion();
        const releaseRegion = resolveDesktopReleaseRegion(metadata);
        const noSandboxOnStartup = platform === 'linux' && application.commandLine.hasSwitch('no-sandbox');
        application.commandLine.appendSwitch('disable-features', resolveDesktopDisabledChromiumFeatures(application.commandLine.getSwitchValue('disable-features')));
        if (platform === 'linux') {
            const passwordStore = resolveDefaultLinuxPasswordStore(this.environment);
            if (passwordStore && !application.commandLine.hasSwitch('password-store')) {
                // Electron chooses its credential backend before ready; keep this synchronous.
                application.commandLine.appendSwitch('password-store', passwordStore);
            }
            application.commandLine.appendSwitch('enable-features', GLOBAL_SHORTCUTS_PORTAL_FEATURES);
            application.setDesktopName(resolveLinuxDesktopFileName(buildEnvironment, launchOptions, releaseRegion));
        }
        /**
     * 地区决定用户数据目录。两地包的 productName 同为 Today，
     * 不按地区分目录会共用同一份 Chromium profile 与单实例锁。
     */ const appName = DESKTOP_LOCAL_RUNTIME.enabled ? 'Jarvis Agent' : resolveApplicationName(launchOptions, buildEnvironment, platform, releaseRegion);
        const userDataDirectoryName = DESKTOP_LOCAL_RUNTIME.enabled ? localProfileName(application.getAppPath()) : resolveUserDataDirectoryName(launchOptions, buildEnvironment, platform, releaseRegion);
        const appDataPath = application.getPath('appData');
        const profileOptions = {
            appDataPath,
            buildEnvironment,
            isDevelopment,
            isPackaged: application.isPackaged,
            localProfileId: launchOptions.localProfileId,
            macosRegion: releaseRegion,
            platform,
            sharedProfileName: userDataDirectoryName
        };
        const profileExists = desktopProfileExists(profileOptions);
        prepareMacOSSharedProfile(profileOptions);
        if (httpProxy) {
            application.commandLine.appendSwitch('proxy-server', httpProxy);
            application.commandLine.appendSwitch('proxy-bypass-list', 'localhost;*.localhost;127.0.0.1;[::1]');
        } else {
            application.commandLine.appendSwitch('no-proxy-server');
        }
        application.setName(appName);
        application.setPath('userData', (0,external_node_path_.join)(appDataPath, userDataDirectoryName));
        if (platform === 'win32') {
            application.setAppUserModelId(PRODUCT_IDENTITIES[releaseRegion][buildEnvironment].appId);
        }
        application.enableSandbox();
        this.value = {
            localMode: DESKTOP_LOCAL_RUNTIME,
            appName,
            applicationBuild,
            buildEnvironment,
            isCanary,
            launchOptions,
            releaseRegion,
            noSandboxOnStartup,
            platform,
            profileExists,
            settingsPath: (0,external_node_path_.join)(application.getPath('userData'), 'settings.json')
        };
        return this.value;
    }
    constructor(){
        this.packagedLogIdentity = {};
    }
}
__decorate([
    inject(DESKTOP_MAIN_APP_OPTIONS),
    __metadata("design:type", typeof DesktopMainAppOptions === "undefined" ? Object : DesktopMainAppOptions)
], DesktopConfiguration.prototype, "options", void 0);
DesktopConfiguration = __decorate([
    injectable()
], DesktopConfiguration);

;

export { DesktopConfiguration };
