import { ShellApplicationPresence } from '../../../application-presence/index';
import { ClientNodeAdapter } from '../../../../../../packages/client-node-adapter/src/adapter/index';
import { ShellRecordingCapsuleIpc } from './modules/ipc/index';
import { ShellRecordingCapsuleWindow } from './modules/window/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class ShellRecordingCapsule {
    install() {
        if (this.installResult) {
            return this.installResult;
        }
        const installResult = this.performInstall();
        this.installResult = installResult;
        return installResult;
    }
    /**
   * 胶囊头像来自当前账号。Account owner 在 `adapter_launch` 之后才可读，
   * 且 `changed` 只在登录 / 切换 / 登出时发布，所以初始快照必须在 owner 就绪后单独读一次。
   */ observeAccount() {
        if (this.accountResult) {
            return this.accountResult;
        }
        const accountResult = this.performObserveAccount();
        this.accountResult = accountResult;
        return accountResult;
    }
    async performInstall() {
        this.ipc.install();
        const presenceSubscription = await this.presence.subscribe('focusChanged', (focused)=>this.window.setForeground(focused));
        await this.window.setForeground(this.presence.isFocused());
        const record = this.adapter.sei.record;
        const subscription = await record.subscribe('stateChanged', async (state)=>{
            await this.window.update(state);
        });
        try {
            const state = await record.getState();
            await this.window.update(state);
        } catch (error) {
            await subscription.unsubscribe();
            await presenceSubscription.unsubscribe();
            throw error;
        }
    }
    async performObserveAccount() {
        const account = this.adapter.sei.account;
        const subscription = await account.subscribe('changed', async (snapshot)=>{
            await this.window.setAccount(snapshot);
        });
        try {
            await this.window.setAccount(await this.readAccountSnapshot());
        } catch (error) {
            await subscription.unsubscribe();
            throw error;
        }
    }
    async readAccountSnapshot() {
        try {
            return await this.adapter.sei.account.getAccountSnapshot();
        } catch (error) {
            // 读不到本地账号快照时按未登录处理（头像退回占位）；后续 changed 事件仍能补上。
            console.error('[desktop] failed to read the account snapshot for the Recording capsule', error);
            return {
                status: (/* inlined export .AccountStatus.SignedOut */"signed-out")
            };
        }
    }
}
__decorate([
    inject(ShellApplicationPresence),
    __metadata("design:type", typeof ShellApplicationPresence === "undefined" ? Object : ShellApplicationPresence)
], ShellRecordingCapsule.prototype, "presence", void 0);
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], ShellRecordingCapsule.prototype, "adapter", void 0);
__decorate([
    inject(ShellRecordingCapsuleIpc),
    __metadata("design:type", typeof ShellRecordingCapsuleIpc === "undefined" ? Object : ShellRecordingCapsuleIpc)
], ShellRecordingCapsule.prototype, "ipc", void 0);
__decorate([
    inject(ShellRecordingCapsuleWindow),
    __metadata("design:type", typeof ShellRecordingCapsuleWindow === "undefined" ? Object : ShellRecordingCapsuleWindow)
], ShellRecordingCapsule.prototype, "window", void 0);
ShellRecordingCapsule = __decorate([
    injectable()
], ShellRecordingCapsule);

;

export { ShellRecordingCapsule };
