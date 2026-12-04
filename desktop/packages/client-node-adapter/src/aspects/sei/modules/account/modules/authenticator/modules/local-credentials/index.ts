import { LOCAL_AUTH_OPERATION, parseLocalCredentials, parseLocalAuthResponse } from '../../../../../../../../../../platform-interface/local-auth-contract.mjs';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { AccountConfig } from '../../../configuration/index';
import { AccountHttpClient } from '../../../http-client/index';
import { AccountSessionTokenClient } from '../auth-client/modules/session-client/modules/token/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';

class AccountLocalCredentialsClient {
    async verify(fetcher, value) {
        const config = this.config.current;
        if (!config.localAuthEnabled) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Local account login is not enabled.');
        }
        let credentials;
        try { credentials = parseLocalCredentials(value); }
        catch { throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Enter a valid local username and password.'); }
        const response = await this.http.request(fetcher, new URL(LOCAL_AUTH_OPERATION.path, config.authBaseUrl), {
            method: LOCAL_AUTH_OPERATION.method,
            headers: await this.http.headers({ contentType: 'application/json', includeOrigin: true }),
            body: JSON.stringify(credentials),
            credentials: 'include',
            redirect: 'error'
        });
        if (response.status !== LOCAL_AUTH_OPERATION.successStatus) {
            if (response.status === 401) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The local username or password is incorrect.', { status: 401 });
            }
            throw interface_error_InterfaceError(await this.http.responseError(response, { invalidArgumentOnBadRequest: true }));
        }
        let payload;
        try { payload = parseLocalAuthResponse(await this.http.readJson(response)); }
        catch { throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The local authentication service returned invalid credentials.'); }
        return { token: await this.token.establish(fetcher, payload.token), userId: payload.user.id };
    }
}
__decorate([inject(AccountConfig), __metadata('design:type', AccountConfig)], AccountLocalCredentialsClient.prototype, 'config', void 0);
__decorate([inject(AccountHttpClient), __metadata('design:type', AccountHttpClient)], AccountLocalCredentialsClient.prototype, 'http', void 0);
__decorate([inject(AccountSessionTokenClient), __metadata('design:type', AccountSessionTokenClient)], AccountLocalCredentialsClient.prototype, 'token', void 0);
AccountLocalCredentialsClient = __decorate([injectable()], AccountLocalCredentialsClient);
export { AccountLocalCredentialsClient };
