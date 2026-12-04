import { CREDENTIAL_KEY_STORE_RESOURCE_NAME } from './consts';
import { WINDOW_CHROME_RESOURCE_NAME } from './consts';
import { TOOL_CATALOG_CLIENT_PLATFORMS } from './consts';
import { TOOL_CATALOG_VERSION_PATTERN } from './consts';
import { ContextedError } from '../../../../packages/utils/src/error';
import { DesktopConfiguration } from '../configuration/index';
import * as external_node_util_ from 'node:util';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











const assets_fileFailureState = (cause)=>{
    try {
        if (typeof cause === 'object' && cause !== null && !external_node_util_.types.isProxy(cause)) {
            return Object.getOwnPropertyDescriptor(cause, 'code')?.value === 'ENOENT' ? 'missing' : 'unavailable';
        }
    } catch  {
    // A failed diagnostic read cannot replace the original filesystem cause.
    }
    return 'unavailable';
};
class DesktopAssets {
    get childWindowLoadingPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'child-window-loading-page', 'index.html');
    }
    get desktopUpdatePagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'desktop-update', 'index.html');
    }
    get desktopUpdatePreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'desktop-update', 'preload.cjs');
    }
    get errorPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'error-page', 'index.html');
    }
    get captureDebugPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'capture-debug', 'index.html');
    }
    get captureDebugPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'capture-debug', 'preload.cjs');
    }
    /** macOS 凭据密钥保管箱 addon；与 window chrome 同样只从签名过的资源目录加载。 */ get credentialKeyStorePath() {
        return this.resolveNativeAddon('TODAY_CREDENTIAL_KEY_STORE_PATH', CREDENTIAL_KEY_STORE_RESOURCE_NAME);
    }
    get debugPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'debug', 'index.html');
    }
    get debugPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'debug', 'preload.cjs');
    }
    get recordDebugPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'record-debug', 'index.html');
    }
    get recordDebugPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'record-debug', 'preload.cjs');
    }
    get deepLinkDebugPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'deep-link-debug', 'index.html');
    }
    get deepLinkDebugPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'deep-link-debug', 'preload.cjs');
    }
    get iconPath() {
        return this.resolveAsset('icon.png');
    }
    get loadingPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'loading-page', 'index.html');
    }
    get logUploadPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'log-upload', 'index.html');
    }
    get logUploadPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'log-upload', 'preload.cjs');
    }
    get preloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'preload', 'desktop.cjs');
    }
    get meetingReminderPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'meeting-reminder', 'index.html');
    }
    get meetingReminderPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'meeting-reminder', 'preload.cjs');
    }
    get meetingReminderMenuPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'meeting-reminder-menu', 'index.html');
    }
    get meetingReminderMenuPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'meeting-reminder-menu', 'preload.cjs');
    }
    get recordingCapsulePagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'recording-capsule', 'index.html');
    }
    get recordingCapsulePreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'recording-capsule', 'preload.cjs');
    }
    get windowChromePath() {
        return this.resolveNativeAddon('TODAY_WINDOW_CHROME_PATH', WINDOW_CHROME_RESOURCE_NAME);
    }
    get toolPermissionsPagePath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'tool-permissions', 'index.html');
    }
    get toolPermissionsPreloadPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'pages', 'tool-permissions', 'preload.cjs');
    }
    get trayIconPath() {
        const filename = {
            darwin: 'tray-iconTemplate.png',
            linux: 'tray-icon-linux.png',
            win32: 'icon.png'
        }[this.configuration.platform];
        return this.resolveAsset(filename);
    }
    webRuntimeServerPath(environment) {
        return (0,external_node_path_.join)(this.configuration.resourcesPath, 'web-runtimes', `${environment}.asar`, 'apps', 'web', 'server.js');
    }
    webRuntimeBuildInfoPath(environment) {
        return (0,external_node_path_.join)(this.configuration.resourcesPath, 'web-runtimes', `${environment}.asar`, 'apps', 'web', 'public', 'build-info.json');
    }
    get webRuntimeManifestPath() {
        return (0,external_node_path_.join)(this.configuration.resourcesPath, 'web-runtimes', 'manifest.json');
    }
    get webRuntimeHostPath() {
        return (0,external_node_path_.join)(this.configuration.application.getAppPath(), 'dist', 'app', 'web-runtime-host.cjs');
    }
    readToolCatalogVersion() {
        if (!this.configuration.application.isPackaged) {
            return undefined;
        }
        let identity;
        try {
            identity = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)((0,external_node_path_.join)(this.configuration.resourcesPath, 'tool-manifest-identity.json'), 'utf8'));
        } catch  {
            throw new Error('Packaged tool catalog identity could not be read.');
        }
        if (typeof identity !== 'object' || identity === null || !('clientPlatform' in identity) || identity.clientPlatform !== TOOL_CATALOG_CLIENT_PLATFORMS[this.configuration.platform] || !('catalogVersion' in identity) || typeof identity.catalogVersion !== 'string' || !TOOL_CATALOG_VERSION_PATTERN.test(identity.catalogVersion)) {
            throw new Error('Packaged tool catalog identity is invalid for this platform.');
        }
        return identity.catalogVersion;
    }
    assertRequiredFiles() {
        const requiredFiles = [
            [
                'desktop_preload',
                this.preloadPath
            ],
            [
                'desktop_update_page',
                this.desktopUpdatePagePath
            ],
            [
                'desktop_update_preload',
                this.desktopUpdatePreloadPath
            ],
            [
                'child_window_loading_page',
                this.childWindowLoadingPagePath
            ],
            [
                'loading_page',
                this.loadingPagePath
            ],
            [
                'error_page',
                this.errorPagePath
            ],
            [
                'capture_debug_page',
                this.captureDebugPagePath
            ],
            [
                'capture_debug_preload',
                this.captureDebugPreloadPath
            ],
            [
                'debug_page',
                this.debugPagePath
            ],
            [
                'debug_preload',
                this.debugPreloadPath
            ],
            [
                'deep_link_debug_page',
                this.deepLinkDebugPagePath
            ],
            [
                'deep_link_debug_preload',
                this.deepLinkDebugPreloadPath
            ],
            [
                'record_debug_page',
                this.recordDebugPagePath
            ],
            [
                'record_debug_preload',
                this.recordDebugPreloadPath
            ],
            [
                'log_upload_page',
                this.logUploadPagePath
            ],
            [
                'log_upload_preload',
                this.logUploadPreloadPath
            ],
            [
                'tool_permissions_page',
                this.toolPermissionsPagePath
            ],
            [
                'tool_permissions_preload',
                this.toolPermissionsPreloadPath
            ],
            [
                'meeting_reminder_page',
                this.meetingReminderPagePath
            ],
            [
                'meeting_reminder_preload',
                this.meetingReminderPreloadPath
            ],
            [
                'meeting_reminder_menu_page',
                this.meetingReminderMenuPagePath
            ],
            [
                'meeting_reminder_menu_preload',
                this.meetingReminderMenuPreloadPath
            ],
            [
                'icon',
                this.iconPath
            ],
            [
                'tray_icon',
                this.trayIconPath
            ],
            ...this.configuration.platform === 'darwin' ? [
                [
                    'recording_capsule_page',
                    this.recordingCapsulePagePath
                ],
                [
                    'recording_capsule_preload',
                    this.recordingCapsulePreloadPath
                ],
                [
                    'window_chrome',
                    this.windowChromePath
                ],
                [
                    'credential_key_store',
                    this.credentialKeyStorePath
                ]
            ] : []
        ];
        for (const [kind, path] of requiredFiles){
            try {
                if ((0,external_node_fs_namespaceObject.statSync)(path).isFile()) {
                    continue;
                }
            } catch (error) {
                throw new ContextedError(`Required shell asset is unavailable: ${path}`, {
                    startupPhase: 'preflight_resource',
                    startupResourceKind: kind,
                    startupOperation: 'stat',
                    startupResourceState: assets_fileFailureState(error)
                }, {
                    cause: error
                });
            }
            throw new ContextedError(`Required shell asset is not a file: ${path}`, {
                startupPhase: 'preflight_resource',
                startupResourceKind: kind,
                startupOperation: 'validate_file',
                startupResourceState: 'not_file'
            });
        }
    }
    /** 开发态允许环境变量指定 addon 路径；打包后只认签名资源目录。 */ resolveNativeAddon(environmentKey, filename) {
        const application = this.configuration.application;
        if (!application.isPackaged) {
            const configuredPath = this.configuration.environment[environmentKey]?.trim();
            if (configuredPath) {
                return configuredPath;
            }
        }
        let directory = (0,external_node_path_.join)(application.getAppPath(), 'dist', 'native', 'macos');
        if (application.isPackaged) {
            directory = (0,external_node_path_.join)(this.configuration.resourcesPath, 'tools', 'macos');
        }
        return (0,external_node_path_.join)(directory, filename);
    }
    resolveAsset(filename) {
        const application = this.configuration.application;
        let assetPath = (0,external_node_path_.join)(application.getAppPath(), 'build', filename);
        if (application.isPackaged) {
            assetPath = (0,external_node_path_.join)(this.configuration.resourcesPath, filename);
        }
        return assetPath;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopAssets.prototype, "configuration", void 0);
DesktopAssets = __decorate([
    injectable()
], DesktopAssets);

;

export { assets_fileFailureState, DesktopAssets };
