import { interface_error_InterfaceError } from '../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../platform-interface/contract/base';
import { requestWithSessionBearer } from './request';





/** Replay only caller-owned bodies; consumed Requests and streams need a body factory. */ const fetchWithSessionBearer = async (account, identity, endpoint, init, options = {})=>{
    const url = new URL(endpoint);
    const apiOrigin = new URL(account.runtimeSnapshot.apiBaseUrl).origin;
    const assertTrusted = ()=>{
        if (url.username || url.password || url.origin !== apiOrigin || new URL(account.runtimeSnapshot.apiBaseUrl).origin !== apiOrigin) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The account API endpoint changed.');
        }
        options.assertCurrent?.();
    };
    return await requestWithSessionBearer(account, identity, async (token)=>{
        const headers = new Headers(init.headers);
        headers.set('Authorization', `Bearer ${token}`);
        return await (options.fetch ?? globalThis.fetch)(url, {
            ...init,
            headers,
            credentials: 'omit',
            redirect: 'error'
        });
    }, {
        signal: init.signal,
        assertCurrent: assertTrusted
    });
};

;

export { fetchWithSessionBearer };
