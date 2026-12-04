import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';







class AccountResponseReader {
    async readJson(response) {
        const text = await this.readText(response);
        if (!text) {
            return {};
        }
        try {
            return JSON.parse(text);
        } catch (error) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned an invalid response.', {
                cause: error
            });
        }
    }
    async readText(response) {
        const text = await response.text();
        if (text.length > (/* inlined export .JSON_RESPONSE_LIMIT */65536)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned an invalid response.');
        }
        return text;
    }
}
AccountResponseReader = __decorate([
    injectable()
], AccountResponseReader);

;

export { AccountResponseReader };
