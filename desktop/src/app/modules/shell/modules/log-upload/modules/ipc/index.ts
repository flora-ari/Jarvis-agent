import { LOG_UPLOAD_CLOSE_CHANNEL } from '../../../../../../../modules/log-upload-api';
import { LOG_UPLOAD_COPY_ID_CHANNEL } from '../../../../../../../modules/log-upload-api';
import { LOG_UPLOAD_GET_STATE_CHANNEL } from '../../../../../../../modules/log-upload-api';
import { LOG_UPLOAD_START_CHANNEL } from '../../../../../../../modules/log-upload-api';
import { LOG_UPLOAD_SUBSCRIBE_CHANNEL } from '../../../../../../../modules/log-upload-api';
import { LOG_UPLOAD_UNSUBSCRIBE_CHANNEL } from '../../../../../../../modules/log-upload-api';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { ShellLogUploadObserver } from '../observer/index';
import { ShellLogUploadWindow } from '../window/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ShellLogUploadIpc {
    install() {
        const ipc = this.configuration.ipc;
        for (const channel of [
            LOG_UPLOAD_CLOSE_CHANNEL,
            LOG_UPLOAD_COPY_ID_CHANNEL,
            LOG_UPLOAD_GET_STATE_CHANNEL,
            LOG_UPLOAD_START_CHANNEL,
            LOG_UPLOAD_SUBSCRIBE_CHANNEL,
            LOG_UPLOAD_UNSUBSCRIBE_CHANNEL
        ]){
            ipc.removeHandler(channel);
        }
        ipc.handle(LOG_UPLOAD_CLOSE_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.close();
        });
        ipc.handle(LOG_UPLOAD_GET_STATE_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            return this.observer.getPresentationState();
        });
        ipc.handle(LOG_UPLOAD_START_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            await this.observer.retryUpload();
        });
        ipc.handle(LOG_UPLOAD_COPY_ID_CHANNEL, async (event)=>{
            this.assertTrustedSender(event);
            const state = this.observer.getPresentationState();
            if (state.status !== (/* inlined export .LocalLogUploadStatus.Completed */"completed") || !state.logId) {
                throw new Error('No completed upload ID is available');
            }
            external_electron_.clipboard.writeText(state.logId);
        });
        ipc.handle(LOG_UPLOAD_SUBSCRIBE_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.setRendererSubscribed(true);
        });
        ipc.handle(LOG_UPLOAD_UNSUBSCRIBE_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            this.window.setRendererSubscribed(false);
        });
    }
    assertTrustedSender(event) {
        if (this.window.isTrustedSender(event)) {
            return;
        }
        throw new Error('Rejected untrusted log upload IPC sender');
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellLogUploadIpc.prototype, "configuration", void 0);
__decorate([
    inject(ShellLogUploadObserver),
    __metadata("design:type", typeof ShellLogUploadObserver === "undefined" ? Object : ShellLogUploadObserver)
], ShellLogUploadIpc.prototype, "observer", void 0);
__decorate([
    inject(ShellLogUploadWindow),
    __metadata("design:type", typeof ShellLogUploadWindow === "undefined" ? Object : ShellLogUploadWindow)
], ShellLogUploadIpc.prototype, "window", void 0);
ShellLogUploadIpc = __decorate([
    injectable()
], ShellLogUploadIpc);

;

export { ShellLogUploadIpc };
