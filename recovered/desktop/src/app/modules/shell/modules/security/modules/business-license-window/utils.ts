import { BUSINESS_LICENSE_ORIGIN } from './consts';
import { BUSINESS_LICENSE_PATH } from './consts';



const isBusinessLicenseUrl = (value)=>{
    try {
        const url = new URL(value);
        return url.origin === BUSINESS_LICENSE_ORIGIN && url.pathname === BUSINESS_LICENSE_PATH && url.username === '' && url.password === '';
    } catch  {
        return false;
    }
};

;

export { isBusinessLicenseUrl };
