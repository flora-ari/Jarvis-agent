import { interface_error_InterfaceError } from '../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../platform-interface/contract/base';




const discardResponse = async (response)=>{
    try {
        if (!response.bodyUsed) {
            await response.body?.cancel();
        }
    } catch  {
    // Already closed/consumed responses must not interfere with auth recovery.
    }
};
/** One bounded recovery budget, optionally shared by a logical operation's fallback requests. */ const createBearerRequester = (getAccessToken)=>{
    let rejectedToken;
    return async (send, options = {})=>{
        const assertCurrent = ()=>{
            options.signal?.throwIfAborted();
            options.assertCurrent?.();
        };
        assertCurrent();
        const token = await getAccessToken();
        assertCurrent();
        if (!token || token === rejectedToken) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The request session is unavailable.');
        }
        const response = await send(token, false);
        if (response.status !== 401 || rejectedToken !== undefined) {
            return response;
        }
        rejectedToken = token;
        let refreshed;
        try {
            assertCurrent();
            refreshed = await getAccessToken({
                forceRefresh: true,
                staleToken: token
            });
            assertCurrent();
        } catch (error) {
            discardResponse(response);
            throw error;
        }
        if (!refreshed || refreshed === token) {
            return response;
        }
        // Do not await cleanup between the fresh credential check and the actual send.
        discardResponse(response);
        return await send(refreshed, true);
    };
};
const requestWithSessionBearer = async (account, identity, send, options)=>{
    const { accountId, environment, sessionGeneration } = identity;
    let previous;
    const request = createBearerRequester(async (refresh)=>{
        if (refresh?.forceRefresh && previous) {
            await account.forceRefreshAuthContext(previous);
            options?.signal?.throwIfAborted();
            options?.assertCurrent?.();
        }
        const auth = await account.getFreshAuthContext();
        if (!auth || auth.accountId !== accountId || auth.environment !== environment || auth.sessionGeneration !== sessionGeneration) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The request account session changed.');
        }
        previous = {
            ...auth
        };
        return auth.accessToken;
    });
    return await request(send, options);
};

;

export { discardResponse, createBearerRequester, requestWithSessionBearer };
