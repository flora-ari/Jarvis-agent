
const utils_normalizeLanguage = (value)=>{
    if (!value) {
        return undefined;
    }
    try {
        return Intl.getCanonicalLocales(decodeURIComponent(value).trim())[0];
    } catch  {
        return undefined;
    }
};

;

export { utils_normalizeLanguage };
