
const asObject = (value)=>{
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return null;
    }
    return value;
};
const escapePattern = (value)=>value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
const pathPrefixPattern = (value, windows)=>{
    if (!windows) {
        return escapePattern(value);
    }
    return [
        ...value
    ].map((character)=>{
        if (character === '\\' || character === '/') {
            return '[\\\\/]';
        }
        if (/[a-z]/iu.test(character)) {
            return `[${character.toLowerCase()}${character.toUpperCase()}]`;
        }
        return escapePattern(character);
    }).join('');
};

;

export { asObject, escapePattern, pathPrefixPattern };
