import { hasExactOrigin } from '../../utils';



/** Only the dedicated settings document can acquire the settings WEI identity. */ const isSettingsPanelWindowUrl = (value, webOrigin)=>{
    if (!hasExactOrigin(value, webOrigin)) {
        return false;
    }
    const url = new URL(value);
    if (url.pathname !== '/settings-panel' || url.username || url.password || url.hash) {
        return false;
    }
    if (!url.search) {
        return true;
    }
    const entries = [
        ...url.searchParams
    ];
    const view = url.searchParams.get('view');
    return entries.length === 1 && view !== null && view.startsWith('/') && !view.startsWith('//') && new URL(view, webOrigin).origin === webOrigin;
};
/** Keep an outside control's center just past the nearest edge, including diagonal corners. */ const projectAxis = (center, limit)=>{
    if (center < 0) {
        return -1;
    }
    if (center >= limit) {
        return limit + 1;
    }
    return center;
};
const projectControlRect = (rect, source, target)=>{
    // Electron's screen space is already DIP, including across displays with different densities.
    const from = source.getContentBounds();
    const to = target.getContentBounds();
    const sourceZoom = source.webContents.getZoomFactor();
    const targetZoom = target.webContents.getZoomFactor();
    const width = rect.width * sourceZoom / targetZoom;
    const height = rect.height * sourceZoom / targetZoom;
    const cx = (from.x - to.x + (rect.x + rect.width / 2) * sourceZoom) / targetZoom;
    const cy = (from.y - to.y + (rect.y + rect.height / 2) * sourceZoom) / targetZoom;
    return {
        x: projectAxis(cx, to.width / targetZoom) - width / 2,
        y: projectAxis(cy, to.height / targetZoom) - height / 2,
        width,
        height
    };
};
const resolveSettingsDisplayWorkArea = (display)=>{
    if (display.workArea) {
        return display.workArea;
    }
    return {
        x: 0,
        y: 0,
        width: display.workAreaSize.width,
        height: display.workAreaSize.height
    };
};
const resolveCenteredSettingsBounds = (workArea, size)=>{
    const width = Math.max(1, Math.round(size.width));
    const height = Math.max(1, Math.min(Math.round(size.height), workArea.height));
    return {
        x: Math.round(workArea.x + Math.max(0, (workArea.width - width) / 2)),
        y: Math.round(workArea.y + Math.max(0, (workArea.height - height) / 2)),
        width,
        height
    };
};
const resolveClampedSettingsBounds = (bounds, workArea, minimumHeight)=>{
    const width = Math.max(1, Math.round(bounds.width));
    const height = Math.max(1, Math.min(workArea.height, Math.max(Math.round(minimumHeight), Math.round(bounds.height))));
    const maxX = workArea.x + Math.max(0, workArea.width - width);
    const maxY = workArea.y + Math.max(0, workArea.height - height);
    return {
        x: Math.min(maxX, Math.max(workArea.x, Math.round(bounds.x))),
        y: Math.min(maxY, Math.max(workArea.y, Math.round(bounds.y))),
        width,
        height
    };
};
const rectanglesIntersect = (left, right)=>left.x < right.x + right.width && left.x + left.width > right.x && left.y < right.y + right.height && left.y + left.height > right.y;
const rectanglesEqual = (left, right)=>left.x === right.x && left.y === right.y && left.width === right.width && left.height === right.height;

;

export { isSettingsPanelWindowUrl, projectAxis, projectControlRect, resolveSettingsDisplayWorkArea, resolveCenteredSettingsBounds, resolveClampedSettingsBounds, rectanglesIntersect, rectanglesEqual };
