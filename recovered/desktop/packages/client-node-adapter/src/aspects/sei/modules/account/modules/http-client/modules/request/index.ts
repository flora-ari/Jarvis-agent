import { combineAbortSignals } from '../../../../../../../../../../utils/src/abort-signal';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { AccountRequestLanguage } from '../../../request-language/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class AccountRequest {
    release(response) {
        const dispose = this.releaseByResponse.get(response);
        this.releaseByResponse.delete(response);
        dispose?.();
    }
    async send(fetcher, input, init) {
        const controller = new AbortController();
        const { signal, dispose } = combineAbortSignals(init?.signal ? [
            controller.signal,
            init.signal
        ] : [
            controller.signal
        ]);
        const timer = setTimeout(()=>controller.abort(), (/* inlined export .DEFAULT_REQUEST_TIMEOUT_MS */15000));
        let response;
        try {
            const headers = await this.language.headers(input, {
                ...init,
                signal
            });
            signal.throwIfAborted();
            response = await fetcher(input, {
                ...init,
                headers,
                signal
            });
            return response;
        } catch (error) {
            if (init?.signal?.aborted) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The account request was cancelled.', {
                    cause: error
                });
            }
            if (controller.signal.aborted) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.DeadlineExceeded, 'The account request timed out.', {
                    cause: error
                });
            }
            if (error instanceof interface_error_InterfaceError) {
                throw interface_error_InterfaceError(error);
            }
            throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'The account service could not be reached.', {
                cause: error
            });
        } finally{
            clearTimeout(timer);
            // The deadline ends at headers. The caller may still abort a streaming body.
            if (response?.body && init?.signal) {
                this.releaseByResponse.set(response, dispose);
            } else {
                dispose();
            }
        }
    }
    constructor(){
        this.releaseByResponse = new WeakMap();
    }
}
__decorate([
    inject(AccountRequestLanguage),
    __metadata("design:type", typeof AccountRequestLanguage === "undefined" ? Object : AccountRequestLanguage)
], AccountRequest.prototype, "language", void 0);
AccountRequest = __decorate([
    injectable()
], AccountRequest);

;

export { AccountRequest };
