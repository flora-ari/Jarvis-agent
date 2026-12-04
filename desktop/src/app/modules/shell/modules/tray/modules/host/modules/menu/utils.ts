import { resolveSupportedLanguage } from '../../../../../../../../../../packages/language/src/index';
import { ENGLISH_TRAY_MENU_COPY } from './consts';
import { CHINESE_TRAY_MENU_COPY } from './consts';
import { TRADITIONAL_CHINESE_TRAY_MENU_COPY } from './consts';
import { JAPANESE_TRAY_MENU_COPY } from './consts';
import { ENGLISH_WINDOWS_TRAY_MENU_COPY } from './consts';
import { CHINESE_WINDOWS_TRAY_MENU_COPY } from './consts';
import { TRADITIONAL_CHINESE_WINDOWS_TRAY_MENU_COPY } from './consts';
import { JAPANESE_WINDOWS_TRAY_MENU_COPY } from './consts';




const resolveTrayMenuCopy = (locale, platform = 'darwin')=>{
    const language = resolveSupportedLanguage(locale);
    if (platform === 'darwin') {
        return ({
            en: ENGLISH_TRAY_MENU_COPY,
            zh: CHINESE_TRAY_MENU_COPY,
            'zh-Hant': TRADITIONAL_CHINESE_TRAY_MENU_COPY,
            ja: JAPANESE_TRAY_MENU_COPY
        })[language];
    }
    return ({
        en: ENGLISH_WINDOWS_TRAY_MENU_COPY,
        zh: CHINESE_WINDOWS_TRAY_MENU_COPY,
        'zh-Hant': TRADITIONAL_CHINESE_WINDOWS_TRAY_MENU_COPY,
        ja: JAPANESE_WINDOWS_TRAY_MENU_COPY
    })[language];
};

;

export { resolveTrayMenuCopy };
