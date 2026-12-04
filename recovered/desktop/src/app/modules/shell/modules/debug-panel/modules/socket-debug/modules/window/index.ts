import { SOCKET_DEBUG_RECORD_CHANNEL } from '../../../../../../../../../modules/socket-debug-api';
import { ShellCaptureDebugWindow } from '../../../capture-debug-window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellSocketDebugWindow {
    close() {
        this.window.close();
    }
    isTrustedSender(event) {
        return this.window.isTrustedSender(event);
    }
    publish(record) {
        const packetEvent = {
            record
        };
        if (!this.window.publish(SOCKET_DEBUG_RECORD_CHANNEL, packetEvent)) {
            this.enqueue(packetEvent);
        }
    }
    setRendererSubscribed(subscribed) {
        this.window.setRendererSubscribed(SOCKET_DEBUG_RECORD_CHANNEL, subscribed);
        if (subscribed) {
            this.flushBacklog();
        }
    }
    async show() {
        await this.window.show();
    }
    enqueue(packetEvent) {
        if (this.backlog.length >= (/* inlined export .MAX_SOCKET_DEBUG_RECORDS */500)) {
            this.backlog.shift();
        }
        this.backlog.push(packetEvent);
    }
    flushBacklog() {
        while(this.backlog.length > 0){
            const packetEvent = this.backlog[0];
            if (!packetEvent || !this.window.publish(SOCKET_DEBUG_RECORD_CHANNEL, packetEvent)) {
                return;
            }
            this.backlog.shift();
        }
    }
    constructor(){
        this.backlog = [];
    }
}
__decorate([
    inject(ShellCaptureDebugWindow),
    __metadata("design:type", typeof ShellCaptureDebugWindow === "undefined" ? Object : ShellCaptureDebugWindow)
], ShellSocketDebugWindow.prototype, "window", void 0);
ShellSocketDebugWindow = __decorate([
    injectable()
], ShellSocketDebugWindow);

;

export { ShellSocketDebugWindow };
