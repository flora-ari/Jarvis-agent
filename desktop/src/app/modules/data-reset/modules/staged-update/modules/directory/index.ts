import { resolveBundleIdentifier } from './utils';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { realpathSync, lstatSync } from 'node:fs';
import * as external_node_path_ from 'node:path';
import * as external_node_child_process_namespaceObject from 'node:child_process';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class DesktopDataResetStagedUpdateDirectory {
    resolve() {
        const { application, platform } = this.configuration;
        if (platform !== 'darwin' || !application.isPackaged) {
            return undefined;
        }
        const executable = realpathSync(application.getPath('exe'));
        const executableDirectory = (0,external_node_path_.dirname)(executable);
        const contentsDirectory = (0,external_node_path_.dirname)(executableDirectory);
        const bundleDirectory = (0,external_node_path_.dirname)(contentsDirectory);
        if (!(0,external_node_path_.isAbsolute)(executable) || (0,external_node_path_.basename)(executableDirectory) !== 'MacOS' || (0,external_node_path_.basename)(contentsDirectory) !== 'Contents' || !(0,external_node_path_.basename)(bundleDirectory).endsWith('.app')) {
            throw new Error('Invalid application bundle.');
        }
        const identifier = resolveBundleIdentifier((0,external_node_child_process_namespaceObject.execFileSync)('/usr/bin/plutil', [
            '-extract',
            'CFBundleIdentifier',
            'raw',
            '-o',
            '-',
            (0,external_node_path_.join)(contentsDirectory, 'Info.plist')
        ], {
            encoding: 'utf8',
            maxBuffer: 4096,
            timeout: 5000
        }));
        const home = application.getPath('home');
        if (!(0,external_node_path_.isAbsolute)(home)) {
            throw new Error('Invalid application home.');
        }
        const directory = (0,external_node_path_.join)(home, 'Library', 'Caches', `${identifier}.ShipIt`);
        const stats = lstatSync(directory, {
            throwIfNoEntry: false
        });
        if (!stats) {
            return undefined;
        }
        if (!stats.isDirectory() || stats.isSymbolicLink()) {
            throw new Error('Invalid staged update directory.');
        }
        return directory;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopDataResetStagedUpdateDirectory.prototype, "configuration", void 0);
DesktopDataResetStagedUpdateDirectory = __decorate([
    injectable()
], DesktopDataResetStagedUpdateDirectory);

;

export { DesktopDataResetStagedUpdateDirectory };
