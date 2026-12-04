import { CLIENT_NODE_PUBLIC_EXECUTABLE_PATH } from '../../../../../../../../consts/identifiers';
import * as external_node_path_ from 'node:path';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








const WINDOWS_VERSION_DIRECTORY = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/iu;
const resolveStableWindowsLoginPath = (executable)=>{
    const directory = external_node_path_.win32.dirname(executable);
    const parent = external_node_path_.win32.dirname(directory);
    const root = external_node_path_.win32.basename(parent).toLowerCase() === 'versions' && WINDOWS_VERSION_DIRECTORY.test(external_node_path_.win32.basename(directory)) ? external_node_path_.win32.dirname(parent) : directory;
    const name = external_node_path_.win32.basename(executable).replace(/\.runtime\.exe$/iu, '.exe');
    return external_node_path_.win32.join(root, name);
};
class DesktopLoginItemHost {
    isSupported() {
        return (process.platform === 'darwin' || process.platform === 'win32') && external_electron_.app.isPackaged;
    }
    read(options) {
        if (process.platform === 'darwin') {
            const settings = external_electron_.app.getLoginItemSettings({
                type: 'mainAppService'
            });
            return settings.status === 'enabled';
        }
        const path = this.windowsLoginPath();
        // Electron's legacy Windows lookup parses this path as a command line.
        // Quote it so install paths containing spaces still match raw launchItems paths.
        const quotedSettings = external_electron_.app.getLoginItemSettings({
            path: `"${path}"`,
            args: []
        });
        // executableWillLaunchAtLogin also includes entries with different arguments.
        // Match the command we register, including the user's StartupApproved choice.
        if (this.hasMatchingEnabledItem(quotedSettings, path)) {
            return true;
        }
        // Also tolerate an unquoted Run value for install paths without spaces.
        if (!path.includes(' ')) {
            const unquotedSettings = external_electron_.app.getLoginItemSettings({
                path,
                args: []
            });
            if (this.hasMatchingEnabledItem(unquotedSettings, path)) {
                return true;
            }
        }
        // If a prior build registered a transient versioned or .runtime.exe path,
        // migrate it back to the stable root launcher so updates do not break openAtLogin.
        if (options?.migrateLegacy !== false) {
            const runtimePath = process.execPath;
            if (runtimePath && runtimePath.toLowerCase() !== path.toLowerCase() && resolveStableWindowsLoginPath(runtimePath).toLowerCase() === path.toLowerCase()) {
                const legacySettings = external_electron_.app.getLoginItemSettings({
                    path: `"${runtimePath}"`,
                    args: []
                });
                if (this.hasMatchingEnabledItem(legacySettings, runtimePath)) {
                    this.set(true);
                    return this.hasMatchingEnabledItem(external_electron_.app.getLoginItemSettings({
                        path: `"${path}"`,
                        args: []
                    }), path);
                }
            }
        }
        return false;
    }
    set(enabled) {
        if (process.platform === 'darwin') {
            external_electron_.app.setLoginItemSettings({
                openAtLogin: enabled,
                type: 'mainAppService'
            });
            return;
        }
        // The stable entry point survives updates. Electron quotes this path and owns the
        // per-user Run / StartupApproved values under the configured AppUserModelId.
        external_electron_.app.setLoginItemSettings({
            openAtLogin: enabled,
            enabled,
            path: this.windowsLoginPath(),
            args: []
        });
    }
    windowsLoginPath() {
        return resolveStableWindowsLoginPath(this.publicExecutablePath);
    }
    hasMatchingEnabledItem(settings, targetPath) {
        return settings.openAtLogin && settings.launchItems.some((item)=>item.scope === 'user' && item.enabled && item.path.toLowerCase() === targetPath.toLowerCase() && item.args.length === 0);
    }
}
__decorate([
    inject(CLIENT_NODE_PUBLIC_EXECUTABLE_PATH),
    __metadata("design:type", String)
], DesktopLoginItemHost.prototype, "publicExecutablePath", void 0);
DesktopLoginItemHost = __decorate([
    injectable()
], DesktopLoginItemHost);

;

export { WINDOWS_VERSION_DIRECTORY, resolveStableWindowsLoginPath, DesktopLoginItemHost };
