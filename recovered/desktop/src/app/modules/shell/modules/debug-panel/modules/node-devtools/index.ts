import { ShellNodeDevToolsWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';






class ShellNodeDevTools {
    get available() {
        return true;
    }
    async show() {
        await this.window.show();
    }
}
__decorate([
    inject(ShellNodeDevToolsWindow),
    __metadata("design:type", typeof ShellNodeDevToolsWindow === "undefined" ? Object : ShellNodeDevToolsWindow)
], ShellNodeDevTools.prototype, "window", void 0);
ShellNodeDevTools = __decorate([
    injectable()
], ShellNodeDevTools);

;

export { ShellNodeDevTools };
