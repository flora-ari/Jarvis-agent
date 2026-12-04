import { isString as lodash_es_isString } from 'lodash-es';



const normalizeRemotePushNotification = (payload)=>{
    const notificationIdValue = payload['notification_id'];
    const notificationId = lodash_es_isString(notificationIdValue) && notificationIdValue.length > 0 ? notificationIdValue : undefined;
    return Object.freeze({
        ...notificationId === undefined ? {} : {
            notificationId
        }
    });
};

;

export { normalizeRemotePushNotification };
