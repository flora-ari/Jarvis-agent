import { interface_error_InterfaceError } from '../../../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../../platform-interface/contract/base';
import { matchesCallback } from '../../../../utils';






const readAuthorizationState = (authorizationUrl)=>{
    let authorization;
    try {
        authorization = new URL(authorizationUrl);
    } catch  {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The OAuth authorization request is invalid.');
    }
    const states = authorization.searchParams.getAll('state');
    if (authorization.protocol !== 'https:' || authorization.username || authorization.password || states.length !== 1 || !states[0]) {
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The OAuth authorization request is invalid.');
    }
    return states[0];
};
const readPendingOAuthCallback = (commandLine, expectedCallback, expectedState)=>{
    let callback;
    for (const argument of commandLine){
        if (argument.length > (/* inlined export .OAUTH_CALLBACK_LIMIT */32768)) {
            continue;
        }
        let url;
        try {
            url = new URL(argument);
        } catch  {
            continue;
        }
        const states = url.searchParams.getAll('state');
        if (!matchesCallback(url, expectedCallback) || states.length !== 1 || states[0] !== expectedState) {
            continue;
        }
        if (callback) {
            return undefined;
        }
        callback = argument;
    }
    return callback;
};

;

export { readAuthorizationState, readPendingOAuthCallback };
