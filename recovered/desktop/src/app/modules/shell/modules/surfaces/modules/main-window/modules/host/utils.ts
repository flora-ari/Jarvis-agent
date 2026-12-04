import { MAIN_WINDOW_USER_MINIMUM_SIZE } from './consts';
import { MAIN_WINDOW_FIXED_CONTENT_SIZE } from './consts';
import { MAIN_WINDOW_INITIAL_LAYOUT } from './consts';
import { MAIN_WINDOW_RESIZABLE_CONTENT_SIZE } from './consts';
import { MAIN_WINDOW_RESIZABLE_MINIMUM_SIZE } from './consts';



const contentSizeMatches = (requested, expected)=>requested.width === expected.width && requested.height === expected.height;
/** Resolves the integer-DIP origin that keeps inverse main-window resizes drift-free. */ const resolveCenteredMainWindowPosition = (previousBounds, resizedBounds)=>({
        x: previousBounds.x + Math.trunc((previousBounds.width - resizedBounds.width) / 2),
        y: previousBounds.y + Math.trunc((previousBounds.height - resizedBounds.height) / 2)
    });
/**
 * The content minimum a Windows or Linux main window takes for a profile
 * request: the user minimum once signed in, the sign-in minimum for the fixed
 * sign-in size, and no change for any other size.
 */ const resolveMainWindowContentMinimum = (requested)=>{
    if (isSignedInMainWindowRequest(requested)) {
        return MAIN_WINDOW_USER_MINIMUM_SIZE;
    }
    if (contentSizeMatches(requested, MAIN_WINDOW_FIXED_CONTENT_SIZE)) {
        return {
            height: MAIN_WINDOW_INITIAL_LAYOUT.minHeight,
            width: MAIN_WINDOW_INITIAL_LAYOUT.minWidth
        };
    }
    return null;
};
/** Whether Web is asking for the signed-in main window profile. */ const isSignedInMainWindowRequest = (requested)=>contentSizeMatches(requested, MAIN_WINDOW_RESIZABLE_CONTENT_SIZE);
const resolveMacOSMainWindowProfile = (requested, workArea, preferred)=>{
    if (contentSizeMatches(requested, MAIN_WINDOW_FIXED_CONTENT_SIZE)) {
        return {
            contentSize: MAIN_WINDOW_FIXED_CONTENT_SIZE,
            fixed: true
        };
    }
    if (!isSignedInMainWindowRequest(requested)) {
        return null;
    }
    // The size the user last chose wins over the profile default, legalized to
    // the user minimum and the display it opens on.
    if (preferred) {
        return {
            contentSize: {
                height: Math.max(MAIN_WINDOW_USER_MINIMUM_SIZE.height, Math.min(preferred.height, workArea.height)),
                width: Math.max(MAIN_WINDOW_USER_MINIMUM_SIZE.width, Math.min(preferred.width, workArea.width))
            },
            fixed: false
        };
    }
    return {
        contentSize: {
            height: Math.max(MAIN_WINDOW_RESIZABLE_MINIMUM_SIZE.height, Math.min(MAIN_WINDOW_RESIZABLE_CONTENT_SIZE.height, workArea.height - (/* inlined export .MAIN_WINDOW_WORK_AREA_INSET */40))),
            width: Math.max(MAIN_WINDOW_RESIZABLE_MINIMUM_SIZE.width, Math.min(MAIN_WINDOW_RESIZABLE_CONTENT_SIZE.width, workArea.width - (/* inlined export .MAIN_WINDOW_WORK_AREA_INSET */40)))
        },
        fixed: false
    };
};
const resolveMainWindowChromeOptions = (platform)=>{
    if (platform === 'darwin') {
        return {
            frame: true,
            hasShadow: true,
            titleBarStyle: 'hiddenInset',
            transparent: false
        };
    }
    return {
        titleBarOverlay: {
            color: '#00000000',
            height: 32,
            ...platform === 'linux' ? {
                symbolColor: '#000000'
            } : {}
        },
        titleBarStyle: 'hidden'
    };
};
const resolveWindowTitle = (application, platform)=>{
    if (application.isPackaged) {
        return `${application.getName()} · 重构版`;
    }
    const platformName = {
        darwin: 'macOS',
        linux: 'Linux',
        win32: 'Windows'
    }[platform];
    return `Today · ${platformName} Dev`;
};

;

export { contentSizeMatches, resolveCenteredMainWindowPosition, resolveMainWindowContentMinimum, isSignedInMainWindowRequest, resolveMacOSMainWindowProfile, resolveMainWindowChromeOptions, resolveWindowTitle };
