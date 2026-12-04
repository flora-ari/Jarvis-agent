import { copyPublicUser } from '../../utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { AccountState } from '../state/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class AccountSelection {
    async list() {
        const record = this.state.getRecord();
        if (!record) {
            return [];
        }
        return [
            {
                user: copyPublicUser(record.user)
            }
        ];
    }
    async switch(accountId) {
        const normalized = accountId.trim();
        if (!normalized) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'An account ID is required.');
        }
        if (this.state.getRecord()?.user.id !== normalized) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'Sign in to use another account on this device.');
        }
    }
}
__decorate([
    inject(AccountState),
    __metadata("design:type", typeof AccountState === "undefined" ? Object : AccountState)
], AccountSelection.prototype, "state", void 0);
AccountSelection = __decorate([
    injectable()
], AccountSelection);

;

export { AccountSelection };
