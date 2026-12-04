import { interface_error_InterfaceError } from '../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../platform-interface/contract/base';
import { fetchWithSessionBearer } from './fetch';





const MAX_SDK_BODY_BYTES = 8 * 1024 * 1024;
// Generated SDK calls use bounded JSON bodies. Multipart and large/streaming requests
// use requestWithSessionBearer and reopen their original payload on each attempt.
const readReplayableBody = async (request)=>{
    if (!request.body) {
        return null;
    }
    const contentType = request.headers.get('Content-Type')?.split(';', 1)[0]?.trim().toLowerCase();
    if (contentType !== 'application/json' && !contentType?.endsWith('+json')) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The API request needs a replayable JSON body.');
    }
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    try {
        while(true){
            request.signal.throwIfAborted();
            const { done, value } = await reader.read();
            if (done) {
                return new Blob(chunks, {
                    type: contentType
                });
            }
            size += value.byteLength;
            if (size > MAX_SDK_BODY_BYTES) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The API request exceeds the replayable JSON limit.');
            }
            chunks.push(new Uint8Array(value));
        }
    } catch (error) {
        await reader.cancel();
        throw error;
    } finally{
        reader.releaseLock();
    }
};
const createSessionBearerFetch = (account, identity, apiBaseUrl, options = {})=>{
    const origin = new URL(apiBaseUrl).origin;
    return async (input, init)=>{
        const request = new Request(input, init);
        if (new URL(request.url).origin !== origin) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The request is outside the account API origin.');
        }
        request.signal.throwIfAborted();
        return await fetchWithSessionBearer(account, identity, request.url, {
            body: await readReplayableBody(request),
            headers: request.headers,
            method: request.method,
            signal: request.signal
        }, options);
    };
};

;

export { MAX_SDK_BODY_BYTES, readReplayableBody, createSessionBearerFetch };
