
const resolveBundleIdentifier = (value)=>{
    const identifier = value.trim();
    if (!/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(identifier)) {
        throw new Error('Invalid application bundle identifier.');
    }
    return identifier;
};

;

export { resolveBundleIdentifier };
