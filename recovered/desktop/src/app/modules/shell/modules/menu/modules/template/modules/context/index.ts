import { resolveMacMenuCopy } from './utils';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellMenuContext {
    get applicationName() {
        return this.configuration.application.getName();
    }
    get copy() {
        return resolveMacMenuCopy(this.configuration.application.getLocale());
    }
    get platform() {
        return this.configuration.platform;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellMenuContext.prototype, "configuration", void 0);
ShellMenuContext = __decorate([
    injectable()
], ShellMenuContext);

;

export { ShellMenuContext };
