import { promises_ } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { resolveDesktopDeepLinkScheme } from '../../../consts/deep-link';
import { createDesktopEntry } from './utils';
import { DesktopConfiguration } from '../configuration/index';
import { DesktopAssets } from '../assets/index';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class DesktopLinuxDesktopIntegration {
    async prepare() {
        if (this.configuration.platform !== 'linux') {
            return;
        }
        const appImage = this.configuration.environment['APPIMAGE'];
        if (!appImage) {
            return;
        }
        try {
            await this.install(appImage);
        } catch  {
            throw new Error('Unable to register the Today AppImage desktop entry and icon. Keep the AppImage in an accessible location and ensure your user application data directory is writable.');
        }
    }
    async install(appImage) {
        if (!(0,external_node_path_.isAbsolute)(appImage) || appImage.includes('=')) {
            throw new Error('The AppImage executable path must be absolute and cannot contain =.');
        }
        // APPIMAGE identifies the persistent file; execPath points inside a temporary mount.
        const appImagePath = await (0,promises_.realpath)(appImage);
        const appImageStat = await (0,promises_.stat)(appImagePath);
        if (!appImageStat.isFile() || appImagePath.includes('=')) {
            throw new Error('The AppImage executable must be a regular file.');
        }
        const { appName, buildEnvironment, launchOptions, releaseRegion } = this.configuration.current;
        const desktopFileName = this.configuration.linuxDesktopFileName;
        const appId = desktopFileName.slice(0, -'.desktop'.length);
        const configuredDataHome = this.configuration.environment['XDG_DATA_HOME'];
        let dataHome = (0,external_node_path_.join)(this.configuration.application.getPath('home'), '.local', 'share');
        if (configuredDataHome && (0,external_node_path_.isAbsolute)(configuredDataHome)) {
            dataHome = configuredDataHome;
        }
        const iconPath = (0,external_node_path_.join)(dataHome, appId, 'icon.png');
        const desktopPath = (0,external_node_path_.join)(dataHome, 'applications', desktopFileName);
        const icon = await (0,promises_.readFile)(this.assets.iconPath);
        if (icon.length === 0) {
            throw new Error('The AppImage icon is empty.');
        }
        const entryOptions = {
            appId,
            appImagePath,
            appName,
            iconPath,
            launchOptions,
            passwordStore: this.configuration.linuxPasswordStore,
            sandboxDisabled: this.configuration.current.noSandboxOnStartup,
            scheme: resolveDesktopDeepLinkScheme(buildEnvironment, releaseRegion)
        };
        const entry = createDesktopEntry(entryOptions);
        // Publish the desktop entry only after its persistent icon is available.
        await this.writeIfChanged(iconPath, icon);
        await this.writeIfChanged(desktopPath, Buffer.from(entry));
        if (launchOptions.isDevelopment) {
            const protocolEntry = createDesktopEntry({
                ...entryOptions,
                protocolCallback: true
            });
            const protocolPath = (0,external_node_path_.join)(dataHome, 'applications', this.configuration.linuxProtocolDesktopFileName);
            await this.writeIfChanged(protocolPath, Buffer.from(protocolEntry));
        }
    }
    async writeIfChanged(path, content) {
        try {
            if ((await (0,promises_.readFile)(path)).equals(content)) {
                return;
            }
        } catch (error) {
            if (error.code !== 'ENOENT') {
                throw error;
            }
        }
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(path), {
            recursive: true
        });
        const temporaryPath = `${path}.${(0,external_node_crypto_.randomUUID)()}.tmp`;
        try {
            await (0,promises_.writeFile)(temporaryPath, content, {
                flag: 'wx',
                mode: 420
            });
            await (0,promises_.rename)(temporaryPath, path);
        } finally{
            await (0,promises_.rm)(temporaryPath, {
                force: true
            });
        }
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopLinuxDesktopIntegration.prototype, "configuration", void 0);
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], DesktopLinuxDesktopIntegration.prototype, "assets", void 0);
DesktopLinuxDesktopIntegration = __decorate([
    injectable()
], DesktopLinuxDesktopIntegration);

;

export { DesktopLinuxDesktopIntegration };
