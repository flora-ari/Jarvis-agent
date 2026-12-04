import { LOGS_DEBUG_EVENT_CHANNEL } from '../../../../../../../../../modules/logs-debug-api';
import { ShellCaptureDebugWindow } from '../../../capture-debug-window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellLogsDebugWindow {
    close() {
        this.window.close();
    }
    isTrustedSender(event) {
        return this.window.isTrustedSender(event);
    }
    publish(event) {
        this.window.publish(LOGS_DEBUG_EVENT_CHANNEL, event);
    }
    setRendererSubscribed(subscribed) {
        this.window.setRendererSubscribed(LOGS_DEBUG_EVENT_CHANNEL, subscribed);
    }
    setClosedHandler(handler) {
        this.window.setClosedHandler(LOGS_DEBUG_EVENT_CHANNEL, handler);
    }
    async show() {
        await this.window.show();
    }
}
__decorate([
    inject(ShellCaptureDebugWindow),
    __metadata("design:type", typeof ShellCaptureDebugWindow === "undefined" ? Object : ShellCaptureDebugWindow)
], ShellLogsDebugWindow.prototype, "window", void 0);
ShellLogsDebugWindow = __decorate([
    injectable()
], ShellLogsDebugWindow);

;

export { ShellLogsDebugWindow };
