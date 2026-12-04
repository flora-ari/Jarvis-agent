import { interface_error_InterfaceError } from '../../../../../../../../../../../../base/interface-error/index';
import { utils_isJsonObject } from '../../../../../../utils';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../../../../platform-interface/contract/base';
import { assertRefreshCredential } from '../../../../../../utils';
import { AccountConfig } from '../../../../../../../configuration/index';
import { AccountHttpClient } from '../../../../../../../http-client/index';
import { AccountSessionTokenClient } from '../token/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class EnabledAccountPhoneOtpClient {
    async requestCode(phoneNumber) {
        const config = this.config.current;
        const response = await this.http.request(globalThis.fetch, new URL('/api/auth/phone-number/send-otp', config.authBaseUrl), {
            method: 'POST',
            headers: await this.http.headers({
                contentType: 'application/json',
                includeOrigin: true
            }),
            body: JSON.stringify({
                phoneNumber
            }),
            redirect: 'error'
        });
        if (!response.ok) {
            throw interface_error_InterfaceError(await this.http.responseError(response, {
                invalidArgumentOnBadRequest: true,
                recognizeRegistrationRestriction: true
            }));
        }
    }
    async verifyCode(fetcher, phoneNumber, code) {
        const config = this.config.current;
        const response = await this.http.request(fetcher, new URL('/api/auth/phone-number/verify', config.authBaseUrl), {
            method: 'POST',
            headers: await this.http.headers({
                contentType: 'application/json',
                includeOrigin: true
            }),
            body: JSON.stringify({
                phoneNumber,
                code
            }),
            credentials: 'include',
            redirect: 'error'
        });
        if (!response.ok) {
            throw await this.verificationError(response);
        }
        const payload = await this.http.readJson(response);
        if (!utils_isJsonObject(payload)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The authentication service returned invalid credentials.');
        }
        const sessionToken = assertRefreshCredential(payload['token'], 'better-auth-session');
        return await this.token.establish(fetcher, sessionToken);
    }
    async verificationError(response) {
        if (response.status === 400 || response.status === 403) {
            let payload;
            try {
                const candidate = await this.http.readJson(response.clone());
                if (utils_isJsonObject(candidate)) {
                    payload = candidate;
                }
            } catch  {
            // Unknown responses retain the shared account error policy below.
            }
            const code = payload?.['code'];
            if (response.status === 400 && (code === 'INVALID_OTP' || code === 'OTP_EXPIRED')) {
                const message = code === 'OTP_EXPIRED' ? 'OTP expired' : 'Invalid OTP';
                return interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, message, {
                    status: response.status
                });
            }
            if (response.status === 403 && code === 'TOO_MANY_ATTEMPTS') {
                return interface_error_InterfaceError(base_InterfaceErrorCode.ResourceExhausted, 'Too many attempts', {
                    status: response.status
                });
            }
        }
        return await this.http.responseError(response, {
            invalidArgumentOnBadRequest: true,
            recognizeRegistrationRestriction: true
        });
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], EnabledAccountPhoneOtpClient.prototype, "config", void 0);
__decorate([
    inject(AccountHttpClient),
    __metadata("design:type", typeof AccountHttpClient === "undefined" ? Object : AccountHttpClient)
], EnabledAccountPhoneOtpClient.prototype, "http", void 0);
__decorate([
    inject(AccountSessionTokenClient),
    __metadata("design:type", typeof AccountSessionTokenClient === "undefined" ? Object : AccountSessionTokenClient)
], EnabledAccountPhoneOtpClient.prototype, "token", void 0);
EnabledAccountPhoneOtpClient = __decorate([
    injectable()
], EnabledAccountPhoneOtpClient);

;

export { EnabledAccountPhoneOtpClient };
