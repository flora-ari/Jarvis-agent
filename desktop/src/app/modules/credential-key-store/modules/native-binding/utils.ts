
const isCredentialKeyStoreNativeBinding = (value)=>{
    if (!value || typeof value !== 'object') {
        return false;
    }
    return 'isEntitled' in value && typeof value.isEntitled === 'function' && 'read' in value && typeof value.read === 'function' && 'write' in value && typeof value.write === 'function' && 'remove' in value && typeof value.remove === 'function';
};

;

export { isCredentialKeyStoreNativeBinding };
