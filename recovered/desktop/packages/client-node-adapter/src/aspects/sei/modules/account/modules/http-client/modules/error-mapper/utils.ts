import { getSafeRegistrationRestrictionMessage } from '../../../authenticator/utils';
import { readAuthResponseDate } from '../../../authenticator/utils';
import { isFinite as lodash_es_isFinite } from 'lodash-es';




const readRegistrationRestrictionMessage = async (response, reader)=>{
    try {
        const text = await reader.readText(response.clone());
        try {
            return getSafeRegistrationRestrictionMessage(JSON.parse(text));
        } catch  {
            return getSafeRegistrationRestrictionMessage(text);
        }
    } catch  {
        return null;
    }
};
const readRetryAfterMs = (response, now = Date.now())=>{
    const value = response.headers.get('Retry-After') ?? response.headers.get('X-Retry-After');
    if (!value) {
        return undefined;
    }
    const seconds = Number(value);
    if (lodash_es_isFinite(seconds) && seconds >= 0) {
        return Math.floor(seconds * 1000);
    }
    const date = Date.parse(value);
    if (!lodash_es_isFinite(date)) {
        return undefined;
    }
    return Math.max(0, date - (readAuthResponseDate(response) ?? now));
};

;

export { readRegistrationRestrictionMessage, readRetryAfterMs };
