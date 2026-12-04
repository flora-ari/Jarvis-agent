import { getPatchTranslateMap } from '../../../packages/i18n-patch/src/patch';
import { resolveSupportedLanguage } from '../../../packages/language/src/index';




const getDesktopText = (key, locale = globalThis.navigator?.language)=>{
    const copy = getPatchTranslateMap(resolveSupportedLanguage(locale));
    return copy[key] ?? getPatchTranslateMap('en')[key] ?? key;
};

;

export { getDesktopText };
