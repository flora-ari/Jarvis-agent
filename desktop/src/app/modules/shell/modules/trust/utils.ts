import { hasExactOrigin } from '../../utils';
import { isBrowserViewerWindowUrl } from '../../utils';
import { isSettingsPanelWindowUrl } from '../settings-window/utils';
import { isArtifactPreviewWindowUrl } from '../../utils';




const matchesHttpAccountSurface = (value, webOrigin, surface)=>{
    if (!hasExactOrigin(value, webOrigin)) {
        return false;
    }
    if (surface === 'browser-viewer') {
        return isBrowserViewerWindowUrl(value, webOrigin);
    }
    if (surface === 'settings') {
        return isSettingsPanelWindowUrl(value, webOrigin);
    }
    if (surface === 'artifact') {
        return isArtifactPreviewWindowUrl(value, webOrigin);
    }
    const { pathname } = new URL(value);
    return pathname === '/feed' || pathname.startsWith('/feed/');
};

;

export { matchesHttpAccountSurface };
