import { resolveWindowsForegroundPath } from './utils';
import { isWindowsForegroundBinding } from './utils';
import { DesktopConfiguration } from '../../../../modules/configuration/index';
import * as external_node_module_namespaceObject from 'node:module';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class WindowsStatusMenuForeground {
    prepare() {
        if (this.binding) {
            return;
        }
        const { application, resourcesPath } = this.configuration;
        const path = resolveWindowsForegroundPath({
            appPath: application.getAppPath(),
            isPackaged: application.isPackaged,
            resourcesPath
        });
        const requireBinding = (0,external_node_module_namespaceObject.createRequire)(path);
        const binding = requireBinding(path);
        if (!isWindowsForegroundBinding(binding)) {
            throw new Error(`Invalid Windows foreground binding: ${path}`);
        }
        this.binding = binding;
        this.bindingPath = path;
    }
    /** Optional diagnostics load this same binding in an isolated utility process. */ getDiagnosticsBindingPath() {
        return this.bindingPath;
    }
    grant(processId) {
        if (!this.binding) {
            throw new Error('The Windows foreground binding has not been prepared.');
        }
        if (!this.binding.allowSetForegroundWindow(processId)) {
            throw new Error('Windows did not allow the status menu host to acquire foreground focus.');
        }
    }
    readRegistryString(hive, subkey, valueName = '') {
        this.prepare();
        if (typeof this.binding?.readRegistryString !== 'function') {
            throw new Error('The Windows native registry reader is unavailable.');
        }
        return this.binding.readRegistryString(hive, subkey, valueName);
    }
    queryProcessMemory(processId) {
        if (typeof this.binding?.queryProcessMemory !== 'function') {
            return null;
        }
        return this.binding.queryProcessMemory(processId);
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], WindowsStatusMenuForeground.prototype, "configuration", void 0);
WindowsStatusMenuForeground = __decorate([
    injectable()
], WindowsStatusMenuForeground);

;

export { WindowsStatusMenuForeground };
