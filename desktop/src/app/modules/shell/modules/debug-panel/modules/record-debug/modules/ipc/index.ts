import { RECORD_DEBUG_GET_DEFAULTS_CHANNEL } from '../../../../../../../../../modules/record-debug-api/consts';
import { RECORD_DEBUG_TRIGGER_CHANNEL } from '../../../../../../../../../modules/record-debug-api/consts';
import { createRecordDebugDefaults } from './utils';
import { parseRecordDebugOffer } from './utils';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import { ShellRecordDebugWindow } from '../window/index';
import { ShellMeetingReminder } from '../../../../../meeting-reminder/index';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ShellRecordDebugIpc {
    install() {
        const ipc = this.configuration.ipc;
        ipc.removeHandler(RECORD_DEBUG_GET_DEFAULTS_CHANNEL);
        ipc.removeHandler(RECORD_DEBUG_TRIGGER_CHANNEL);
        ipc.handle(RECORD_DEBUG_GET_DEFAULTS_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            return createRecordDebugDefaults(Date.now(), (0,external_node_crypto_.randomUUID)());
        });
        ipc.handle(RECORD_DEBUG_TRIGGER_CHANNEL, (event, value)=>{
            this.assertTrustedSender(event);
            this.reminder.simulate(parseRecordDebugOffer(value, Date.now()));
        });
    }
    assertTrustedSender(event) {
        if (this.window.isTrustedSender(event)) {
            return;
        }
        throw new Error('Rejected untrusted Record debug IPC sender');
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellRecordDebugIpc.prototype, "configuration", void 0);
__decorate([
    inject(ShellRecordDebugWindow),
    __metadata("design:type", typeof ShellRecordDebugWindow === "undefined" ? Object : ShellRecordDebugWindow)
], ShellRecordDebugIpc.prototype, "window", void 0);
__decorate([
    inject(ShellMeetingReminder),
    __metadata("design:type", typeof ShellMeetingReminder === "undefined" ? Object : ShellMeetingReminder)
], ShellRecordDebugIpc.prototype, "reminder", void 0);
ShellRecordDebugIpc = __decorate([
    injectable()
], ShellRecordDebugIpc);

;

export { ShellRecordDebugIpc };
