
const isSameRemotePushRegistrationOwner = (left, right)=>left.accountId === right.accountId && left.environment === right.environment;
const toPushTokenBody = (deviceId, registration)=>({
        apnsToken: registration.token,
        deviceId,
        platform: registration.platform
    });

;

export { isSameRemotePushRegistrationOwner, toPushTokenBody };
