import { TOOLS_DEBUG_RECORD_CHANNEL } from '../../../../../../../../../modules/tools-debug-api';
import { ShellCaptureDebugWindow } from '../../../capture-debug-window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellToolsDebugWindow {
    close() {
        this.window.close();
    }
    isTrustedSender(event) {
        return this.window.isTrustedSender(event);
    }
    publish(event) {
        this.window.publish(TOOLS_DEBUG_RECORD_CHANNEL, event);
    }
    setRendererSubscribed(subscribed) {
        this.window.setRendererSubscribed(TOOLS_DEBUG_RECORD_CHANNEL, subscribed);
    }
    async show() {
        await this.window.show();
    }
}
__decorate([
    inject(ShellCaptureDebugWindow),
    __metadata("design:type", typeof ShellCaptureDebugWindow === "undefined" ? Object : ShellCaptureDebugWindow)
], ShellToolsDebugWindow.prototype, "window", void 0);
ShellToolsDebugWindow = __decorate([
    injectable()
], ShellToolsDebugWindow);

;

export { ShellToolsDebugWindow };
