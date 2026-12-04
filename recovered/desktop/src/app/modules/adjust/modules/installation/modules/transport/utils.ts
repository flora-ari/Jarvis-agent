import { adjust_utils_isRecord } from '../../../../utils';



const readDesktopAdjustErrorCode = (responseText)=>{
    try {
        const value = JSON.parse(responseText);
        if (adjust_utils_isRecord(value) && typeof value['code'] === 'string') {
            return value['code'];
        }
    } catch  {
    // Status remains authoritative when the optional error envelope is invalid.
    }
    return undefined;
};

;

export { readDesktopAdjustErrorCode };
