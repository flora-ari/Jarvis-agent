import en_namespaceObject from '../locales/en.json'
import ja_namespaceObject from '../locales/ja.json'
import zh_namespaceObject from '../locales/zh.json'
import zh_Hant_namespaceObject from '../locales/zh-Hant.json'






const patchMaps = {
    en: en_namespaceObject,
    ja: ja_namespaceObject,
    zh: zh_namespaceObject,
    'zh-Hant': zh_Hant_namespaceObject
};
/**
 * Resolve only the local patch overlay. This entry stays free of the published
 * catalog runtime so browser boot bundles can consume it without CommonJS
 * helpers.
 */ const getPatchTranslateMap = (language)=>patchMaps[language] ?? patchMaps['en'] ?? {};

;

export { patchMaps, getPatchTranslateMap };
