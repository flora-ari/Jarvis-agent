
const size_preference_utils_isFileNotFoundError = (error)=>error instanceof Error && 'code' in error && error.code === 'ENOENT';
/**
 * Legalizes a stored or reported window size to the main window's constraints:
 * finite, positive, whole DIPs, and no smaller than `minimum`. Anything else is
 * not a size the user could have chosen, so it reads as no preference.
 */ const parseMainWindowSizePreference = (value, minimum)=>{
    if (!value || typeof value !== 'object') {
        return undefined;
    }
    const { height, width } = value;
    if (typeof width !== 'number' || typeof height !== 'number' || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return undefined;
    }
    return {
        height: Math.max(minimum.height, Math.round(height)),
        width: Math.max(minimum.width, Math.round(width))
    };
};

;

export { size_preference_utils_isFileNotFoundError, parseMainWindowSizePreference };
