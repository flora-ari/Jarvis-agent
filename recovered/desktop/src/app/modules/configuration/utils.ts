import { base_RuntimeEnvironment } from '../../../../packages/platform-interface/contract/base';
import { BACKEND_LANE_PATTERN } from './consts';
import { LINUX_DESKTOP_FILE_NAMES } from './consts';
import { LINUX_DEVELOPMENT_DESKTOP_ID } from './consts';
import { node_inspection_DESKTOP_DEVELOPMENT_SUPERVISOR_ARGUMENT_NAME } from '../../../consts/node-inspection';
import { LOCAL_WEB_ORIGIN } from './consts';
import { resolveDesktopEnvironmentHttpProxy } from '../../../utils/proxy-environment';
import { isDesktopDevelopmentSupervisorDirectory } from '../../../utils/node-inspection';
import { DESKTOP_BUILD_ENVIRONMENT_METADATA_KEY } from './consts';
import { DESKTOP_RELEASE_REGION_METADATA_KEY } from '../../../../packages/vars/src/desktop-identity';
import { isDesktopReleaseRegion } from '../../../../packages/vars/src/desktop-identity';
import { consts_DESKTOP_APPLICATION_BUILD_METADATA_KEY } from './consts';
import { DESKTOP_MAC_REGION_PRODUCT_NAMES } from './consts';
import { DESKTOP_WINDOWS_CHANNEL_PRODUCT_NAMES } from './consts';
import { PRODUCT_IDENTITIES } from './consts';
import { DESKTOP_REGION_USER_DATA_NAMES } from './consts';
import { DESKTOP_WINDOWS_REGION_USER_DATA_NAMES } from './consts';
import { DESKTOP_NON_MAC_REGION_USER_DATA_NAMES } from './consts';
import { base_ClientRuntimePlatform } from '../../../../packages/platform-interface/contract/base';
import * as external_node_path_ from 'node:path';
import { isEmpty as lodash_es_isEmpty } from 'lodash-es';










const resolveDesktopDisabledChromiumFeatures = (existingValue)=>{
    const features = existingValue.split(',').map((feature)=>feature.trim()).filter(Boolean);
    // Chromium's cold-start SW preload can spin its native pipe watcher on IPC responses.
    // Disable only this optimization; ordinary Service Worker fetches and caches still work.
    return [
        ...new Set([
            ...features,
            'ServiceWorkerAutoPreload'
        ])
    ].join(',');
};
const resolveDefaultLinuxPasswordStore = (environment)=>{
    const desktops = (environment['XDG_CURRENT_DESKTOP'] ?? '').split(':').map((desktop)=>desktop.trim().toLowerCase());
    if (desktops.includes('hyprland') && !desktops.includes('kde')) {
        return 'gnome-libsecret';
    }
    return undefined;
};
const configuration_utils_isRuntimeEnvironment = (value)=>{
    return value === base_RuntimeEnvironment.Development || value === base_RuntimeEnvironment.Staging || value === base_RuntimeEnvironment.Production;
};
const utils_readMetadataValue = (metadata, key)=>{
    if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) {
        return undefined;
    }
    return metadata[key];
};
const readArgument = (arguments_, name)=>{
    const prefix = `--${name}=`;
    return arguments_.find((argument)=>argument.startsWith(prefix))?.slice(prefix.length);
};
const resolveBackendLane = (value)=>{
    const lane = value?.trim();
    if (!lane) {
        return undefined;
    }
    if (!BACKEND_LANE_PATTERN.test(lane)) {
        throw new Error('BACKEND_LANE must be 1 to 128 letters, numbers, dots, underscores, or hyphens starting with a letter or number');
    }
    return lane;
};
const resolveInspectPort = (value)=>{
    const configuredPort = value?.trim();
    if (!configuredPort) {
        return (/* inlined export .DEFAULT_INSPECT_PORT */9222);
    }
    const port = Number(configuredPort);
    if (!/^\d+$/u.test(configuredPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('INSPECT_PORT must be an integer from 1 to 65535');
    }
    return port;
};
const resolveLocalProfileId = (value)=>{
    const profileId = value?.trim();
    if (!profileId) {
        return undefined;
    }
    if (!/^[a-f0-9]{12}$/u.test(profileId)) {
        throw new Error('local-profile-id must be a 12-character lowercase hexadecimal value');
    }
    return profileId;
};
const resolveLinuxDesktopFileName = (buildEnvironment, launchOptions, releaseRegion = (/* inlined export .DEFAULT_DESKTOP_RELEASE_REGION */"global"))=>{
    if (!launchOptions.isDevelopment) {
        return LINUX_DESKTOP_FILE_NAMES[releaseRegion][buildEnvironment];
    }
    const profileId = resolveLocalProfileId(launchOptions.localProfileId);
    if (profileId) {
        return `${LINUX_DEVELOPMENT_DESKTOP_ID}.${profileId}.desktop`;
    }
    return `${LINUX_DEVELOPMENT_DESKTOP_ID}.desktop`;
};
const resolveLinuxProtocolDesktopFileName = (buildEnvironment, launchOptions, releaseRegion = (/* inlined export .DEFAULT_DESKTOP_RELEASE_REGION */"global"))=>{
    const fileName = resolveLinuxDesktopFileName(buildEnvironment, launchOptions, releaseRegion);
    if (launchOptions.isDevelopment) {
        return `${fileName.slice(0, -'.desktop'.length)}.protocol.desktop`;
    }
    return fileName;
};
const resolveLocalWebOrigin = (value)=>{
    const configuredOrigin = value?.trim();
    if (!configuredOrigin) {
        return undefined;
    }
    try {
        const url = new URL(configuredOrigin);
        const { hash, hostname, password, pathname, port, protocol, search, username } = url;
        if (protocol !== 'http:' || hostname !== 'localhost' || !port || username || password || pathname !== '/' || search || hash) {
            throw new Error();
        }
        return url.origin;
    } catch  {
        throw new Error('local-web-origin must be an http://localhost:<port> origin');
    }
};
const parseDesktopLaunchOptions = (arguments_, environment, isPackaged, lane, platform)=>{
    const { BACKEND_LANE: environmentBackendLane, INSPECTABLE: inspectableValue, INSPECT_PORT: inspectPortValue, TODAY_DESKTOP_ENV: desktopEnvironment, TODAY_ENV: configuredEnvironment } = environment;
    const argumentEnvironment = readArgument(arguments_, 'environment');
    const argumentLocalProfileId = readArgument(arguments_, 'local-profile-id');
    const argumentLocalWebOrigin = readArgument(arguments_, 'local-web-origin');
    const environmentValue = argumentEnvironment ?? configuredEnvironment ?? desktopEnvironment;
    const isDevelopment = arguments_.includes('--development');
    const developmentSupervisorDirectory = readArgument(arguments_, node_inspection_DESKTOP_DEVELOPMENT_SUPERVISOR_ARGUMENT_NAME);
    const localProfileId = resolveLocalProfileId(argumentLocalProfileId);
    const usesLocalWebProxy = arguments_.includes('--local-web-proxy');
    const localWebOrigin = resolveLocalWebOrigin(argumentLocalWebOrigin ?? (usesLocalWebProxy ? LOCAL_WEB_ORIGIN : undefined));
    const configuredBackendLane = isPackaged ? lane : environmentBackendLane;
    const backendLane = resolveBackendLane(configuredBackendLane);
    const httpProxy = resolveDesktopEnvironmentHttpProxy(environment);
    const inspectable = inspectableValue?.trim() === 'true';
    const inspectPort = inspectable ? resolveInspectPort(inspectPortValue) : undefined;
    if (localWebOrigin && !isDevelopment) {
        throw new Error('Local Web origin requires --development');
    }
    // Windows/Linux external callbacks share one OS handler. Their isolated profiles
    // require the existing development registration lease and restoration lifecycle.
    if (localProfileId && !isDevelopment && platform !== 'darwin') {
        throw new Error('local-profile-id requires --development outside macOS');
    }
    if (developmentSupervisorDirectory !== undefined && !isDesktopDevelopmentSupervisorDirectory(developmentSupervisorDirectory)) {
        throw new Error('development-supervisor must be a private Desktop temporary directory');
    }
    if (developmentSupervisorDirectory && !isDevelopment) {
        throw new Error('development-supervisor requires --development');
    }
    let environmentOverride;
    if (backendLane) {
        environmentOverride = base_RuntimeEnvironment.Development;
    } else if (configuration_utils_isRuntimeEnvironment(environmentValue)) {
        environmentOverride = environmentValue;
    } else if (localWebOrigin) {
        environmentOverride = base_RuntimeEnvironment.Development;
    } else if (isDevelopment) {
        environmentOverride = base_RuntimeEnvironment.Development;
    }
    return {
        ...backendLane ? {
            backendLane
        } : {},
        ...developmentSupervisorDirectory ? {
            developmentSupervisorDirectory
        } : {},
        ...environmentOverride ? {
            environmentOverride
        } : {},
        ...httpProxy ? {
            httpProxy
        } : {},
        ...inspectable ? {
            inspectable: true,
            inspectPort
        } : {},
        isDevelopment,
        ...localProfileId ? {
            localProfileId
        } : {},
        ...localWebOrigin ? {
            localWebOrigin
        } : {}
    };
};
const resolveBuildEnvironment = (metadata)=>{
    const value = utils_readMetadataValue(metadata, DESKTOP_BUILD_ENVIRONMENT_METADATA_KEY);
    if (configuration_utils_isRuntimeEnvironment(value)) {
        return value;
    }
    return base_RuntimeEnvironment.Production;
};
/**
 * 地区由打包期写入的元数据决定。与构建期不同，这里对非法值回落而不是抛错：
 * 包已出厂，抛错会让应用完全无法启动，比目录归属错误更严重；
 * 该元数据由构建脚本写入，不属于用户可改的输入。
 */ const resolveDesktopReleaseRegion = (metadata)=>{
    const value = utils_readMetadataValue(metadata, DESKTOP_RELEASE_REGION_METADATA_KEY);
    if (isDesktopReleaseRegion(value)) {
        return value;
    }
    return (/* inlined export .DEFAULT_DESKTOP_RELEASE_REGION */"global");
};
const resolvePackagedLogIdentity = (metadata)=>{
    const build = utils_readMetadataValue(metadata, consts_DESKTOP_APPLICATION_BUILD_METADATA_KEY);
    const channel = utils_readMetadataValue(metadata, 'todayDesktopMacReleaseChannel');
    return {
        ...typeof build === 'string' && build.trim() ? {
            desktopBuild: build.trim()
        } : {},
        ...channel === 'canary' || channel === 'beta' || channel === 'release' ? {
            releaseChannel: channel
        } : {}
    };
};
const resolveApplicationName = (launchOptions, buildEnvironment, platform, releaseRegion = (/* inlined export .DEFAULT_DESKTOP_RELEASE_REGION */"global"))=>{
    const productName = platform === 'darwin' ? DESKTOP_MAC_REGION_PRODUCT_NAMES[releaseRegion][buildEnvironment] : platform === 'win32' ? DESKTOP_WINDOWS_CHANNEL_PRODUCT_NAMES[buildEnvironment] : PRODUCT_IDENTITIES[releaseRegion][buildEnvironment].productName;
    if (launchOptions.isDevelopment) {
        return `${productName} Local`;
    }
    return productName;
};
const resolveUserDataDirectoryName = (launchOptions, buildEnvironment, platform, releaseRegion = (/* inlined export .DEFAULT_DESKTOP_RELEASE_REGION */"global"))=>{
    const productName = platform === 'darwin' ? DESKTOP_REGION_USER_DATA_NAMES[releaseRegion][buildEnvironment] : platform === 'win32' ? DESKTOP_WINDOWS_REGION_USER_DATA_NAMES[releaseRegion][buildEnvironment] : DESKTOP_NON_MAC_REGION_USER_DATA_NAMES[releaseRegion][buildEnvironment];
    const applicationName = launchOptions.isDevelopment ? `${productName} Local` : productName;
    if (!launchOptions.localProfileId) {
        return applicationName;
    }
    return `${applicationName}-${launchOptions.localProfileId}`;
};
const resolveClientRuntimePlatform = (platform)=>{
    if (platform === 'darwin') {
        return base_ClientRuntimePlatform.MacOS;
    }
    if (platform === 'win32') {
        return base_ClientRuntimePlatform.Windows;
    }
    return base_ClientRuntimePlatform.Linux;
};
const resolveClientNodeLogsConfig = (options)=>{
    const { appVersion, buildEnvironment, environment, environmentOverride, logs, platform, releaseRegion, userDataPath } = options;
    const postHogHost = logs?.postHogHost?.trim() || environment['NEXT_PUBLIC_POSTHOG_HOST']?.trim() || 'https://us.i.posthog.com';
    const postHogTokenDev = logs?.postHogTokenDev?.trim() || environment['NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN_DEV']?.trim();
    const postHogTokenProd = logs?.postHogTokenProd?.trim() || environment['NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN_PROD']?.trim();
    const postHogShadowHost = logs?.postHogShadowHost?.trim() || environment['NEXT_PUBLIC_POSTHOG_SHADOW_HOST']?.trim();
    const postHogShadowTokenDev = logs?.postHogShadowTokenDev?.trim() || environment['NEXT_PUBLIC_POSTHOG_SHADOW_PROJECT_TOKEN_DEV']?.trim();
    const postHogShadowTokenProd = logs?.postHogShadowTokenProd?.trim() || environment['NEXT_PUBLIC_POSTHOG_SHADOW_PROJECT_TOKEN_PROD']?.trim();
    const sentryDsn = logs?.sentryDsn?.trim() || environment['NEXT_PUBLIC_SENTRY_DSN']?.trim();
    const postHog = {};
    const postHogShadow = {};
    const sentry = {};
    if (postHogTokenDev && !options.demoActive) {
        postHog[base_RuntimeEnvironment.Development] = {
            host: postHogHost,
            projectToken: postHogTokenDev
        };
    }
    if (postHogTokenProd && !options.demoActive) {
        const profile = {
            host: postHogHost,
            projectToken: postHogTokenProd
        };
        postHog[base_RuntimeEnvironment.Staging] = profile;
        postHog[base_RuntimeEnvironment.Production] = profile;
    }
    if (postHogShadowHost && postHogShadowTokenDev && !options.demoActive) {
        postHogShadow[base_RuntimeEnvironment.Development] = {
            host: postHogShadowHost,
            projectToken: postHogShadowTokenDev
        };
    }
    if (postHogShadowHost && postHogShadowTokenProd && !options.demoActive) {
        const profile = {
            host: postHogShadowHost,
            projectToken: postHogShadowTokenProd
        };
        postHogShadow[base_RuntimeEnvironment.Staging] = profile;
        postHogShadow[base_RuntimeEnvironment.Production] = profile;
    }
    if (sentryDsn) {
        const profile = {
            dsn: sentryDsn
        };
        sentry[base_RuntimeEnvironment.Development] = profile;
        sentry[base_RuntimeEnvironment.Staging] = profile;
        sentry[base_RuntimeEnvironment.Production] = profile;
    }
    const installerDiagnosticsRoots = [];
    if (platform === 'win32') {
        const locations = [
            {
                name: 'localappdata',
                base: environment.LOCALAPPDATA
            },
            {
                name: 'temp',
                base: environment.TEMP || environment.TMP
            }
        ];
        for (const { name, base } of locations){
            if (base) {
                installerDiagnosticsRoots.push({
                    name,
                    path: (0,external_node_path_.join)(base, 'Today', 'InstallerDiagnostics')
                });
            }
        }
    }
    return {
        filePath: (0,external_node_path_.join)(userDataPath, 'logs', 'client.ndjson'),
        ...installerDiagnosticsRoots.length ? {
            installerDiagnosticsRoots
        } : {},
        appVersion,
        platform: resolveClientRuntimePlatform(platform),
        region: releaseRegion === 'cn' ? 'cn' : 'oversea',
        defaultEnvironment: environmentOverride ?? buildEnvironment,
        ...lodash_es_isEmpty(postHog) ? {} : {
            postHog
        },
        ...lodash_es_isEmpty(postHogShadow) ? {} : {
            postHogShadow
        },
        ...lodash_es_isEmpty(sentry) ? {} : {
            sentry
        }
    };
};

;

export { resolveDesktopDisabledChromiumFeatures, resolveDefaultLinuxPasswordStore, configuration_utils_isRuntimeEnvironment, utils_readMetadataValue, readArgument, resolveBackendLane, resolveInspectPort, resolveLocalProfileId, resolveLinuxDesktopFileName, resolveLinuxProtocolDesktopFileName, resolveLocalWebOrigin, parseDesktopLaunchOptions, resolveBuildEnvironment, resolveDesktopReleaseRegion, resolvePackagedLogIdentity, resolveApplicationName, resolveUserDataDirectoryName, resolveClientRuntimePlatform, resolveClientNodeLogsConfig };
