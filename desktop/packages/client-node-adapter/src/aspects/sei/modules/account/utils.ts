import { isEqual as lodash_es_isEqual } from 'lodash-es';




const copyPublicUser = (user)=>{
    const copy = {
        id: user.id
    };
    if (user.displayName !== undefined) {
        copy.displayName = user.displayName;
    }
    if (user.email !== undefined) {
        copy.email = user.email;
    }
    if (user.identifier !== undefined) {
        copy.identifier = user.identifier;
    }
    if (user.avatarUrl !== undefined) {
        copy.avatarUrl = user.avatarUrl;
    }
    return Object.freeze(copy);
};
const snapshotsEqual = (left, right)=>{
    if (left.status !== right.status) {
        return false;
    }
    if (left.status === (/* inlined export .AccountStatus.SignedOut */"signed-out") || right.status === (/* inlined export .AccountStatus.SignedOut */"signed-out")) {
        return true;
    }
    return lodash_es_isEqual(left.user, right.user);
};

;

export { copyPublicUser, snapshotsEqual };
