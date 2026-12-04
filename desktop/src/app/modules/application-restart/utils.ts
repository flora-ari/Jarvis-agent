import { deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT } from '../../../consts/deep-link';
import { deep_link_DESKTOP_PROTOCOL_RESTORE_ARGUMENT } from '../../../consts/deep-link';
import { DESKTOP_DEEP_LINK_SCHEMES } from '../../../../packages/vars/src/desktop-identity';
import { isDesktopOAuthCallbackUrl } from '../../../consts/deep-link';
import { DESKTOP_OAUTH_CALLBACK_SCHEME } from '../../../consts/deep-link';




const filterDesktopRestartArguments = (arguments_)=>{
    return arguments_.filter((argument)=>{
        if (argument === deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT || argument === deep_link_DESKTOP_PROTOCOL_RESTORE_ARGUMENT || DESKTOP_DEEP_LINK_SCHEMES.some((scheme)=>isDesktopOAuthCallbackUrl(argument, scheme))) {
            return false;
        }
        try {
            const url = new URL(argument);
            return url.protocol !== `${DESKTOP_OAUTH_CALLBACK_SCHEME}:`;
        } catch  {
            return true;
        }
    });
};
const withDesktopPasswordStore = (arguments_, passwordStore)=>{
    if (passwordStore === undefined) {
        return [
            ...arguments_
        ];
    }
    const result = [];
    for(let index = 0; index < arguments_.length; index++){
        const argument = arguments_[index];
        if (argument === '--') {
            return [
                ...result,
                `--password-store=${passwordStore}`,
                ...arguments_.slice(index)
            ];
        }
        if (argument === '--password-store') {
            const value = arguments_[index + 1];
            if (value !== undefined && !value.startsWith('--')) {
                index++;
            }
            continue;
        }
        if (!argument.startsWith('--password-store=')) {
            result.push(argument);
        }
    }
    return [
        ...result,
        `--password-store=${passwordStore}`
    ];
};

;

export { filterDesktopRestartArguments, withDesktopPasswordStore };
