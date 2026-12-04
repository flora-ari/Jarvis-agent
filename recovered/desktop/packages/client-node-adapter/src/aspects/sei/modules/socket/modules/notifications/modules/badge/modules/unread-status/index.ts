import { getV1UnreadStatus } from '../../../../../../../../../../../../api-client/src/generated/sdk.gen';
import { toUserSocketSessionIdentity } from '../../../../../../utils';
import { AccountShellService } from '../../../../../../../account/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class SocketUnreadStatus {
    async read() {
        const context = await this.account.getFreshUserSocketAuthContext();
        if (!context) {
            return null;
        }
        const client = await this.account.createApiClient(context);
        const result = await getV1UnreadStatus({
            client
        });
        if (!result.response?.ok || !result.data) {
            throw new Error(`unread status rejected with status ${result.response?.status ?? 'none'}`);
        }
        return {
            identity: toUserSocketSessionIdentity(context),
            unreadCount: result.data.unreadCount
        };
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], SocketUnreadStatus.prototype, "account", void 0);
SocketUnreadStatus = __decorate([
    injectable()
], SocketUnreadStatus);

;

export { SocketUnreadStatus };
