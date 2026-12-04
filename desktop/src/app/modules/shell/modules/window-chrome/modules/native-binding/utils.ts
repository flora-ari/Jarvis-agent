
const isWindowChromeNativeBinding = (value)=>{
    if (!value || typeof value !== 'object') {
        return false;
    }
    return 'setWindowResizeConstraint' in value && typeof value.setWindowResizeConstraint === 'function' && 'onPointerDownOutside' in value && typeof value.onPointerDownOutside === 'function' && 'removePointerDownOutside' in value && typeof value.removePointerDownOutside === 'function' && 'setWindowCursor' in value && typeof value.setWindowCursor === 'function' && 'applyAuthenticationMainWindowChrome' in value && typeof value.applyAuthenticationMainWindowChrome === 'function' && 'applyRoundedWindowChrome' in value && typeof value.applyRoundedWindowChrome === 'function' && 'applyRoundedBackdrops' in value && typeof value.applyRoundedBackdrops === 'function' && 'restoreApplicationMainWindowChrome' in value && typeof value.restoreApplicationMainWindowChrome === 'function';
};

;

export { isWindowChromeNativeBinding };
