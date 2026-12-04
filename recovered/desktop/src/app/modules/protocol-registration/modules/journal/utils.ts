import { isDesktopDeepLinkScheme } from '../../../../../../packages/vars/src/desktop-identity';
import { DESKTOP_OAUTH_CALLBACK_SCHEME } from '../../../../../consts/deep-link';




const parseProtocolJournal = (content)=>{
    if (content.length > 3 * 1024 * 1024) {
        throw new Error('The saved protocol registration is too large.');
    }
    const value = JSON.parse(content);
    if (!value || value.version !== 1 || !Number.isSafeInteger(value.pid) || value.pid <= 0 || !Array.isArray(value.records) || value.records.length > 2) {
        throw new Error('The saved protocol registration is invalid.');
    }
    const schemes = new Set();
    for (const record of value.records){
        if (!record || !isDesktopDeepLinkScheme(record.scheme) && record.scheme !== DESKTOP_OAUTH_CALLBACK_SCHEME || schemes.has(record.scheme) || typeof record.owner !== 'string' || record.owner.length === 0 || record.owner.length > 16384 || !record.previous) {
            throw new Error('The saved protocol registration is invalid.');
        }
        const mapping = record.previous;
        if (mapping.kind === 'windows') {
            if (mapping.registry !== null && typeof mapping.registry !== 'string') {
                throw new Error('The saved Windows protocol registration is invalid.');
            }
        } else if (mapping.kind === 'linux') {
            if (mapping.desktopFile !== null && typeof mapping.desktopFile !== 'string') {
                throw new Error('The saved Linux protocol registration is invalid.');
            }
        } else {
            throw new Error('The saved protocol registration platform is invalid.');
        }
        schemes.add(record.scheme);
    }
    return value;
};

;

export { parseProtocolJournal };
