
// Outer shape and edge distance own the nested corner geometry.
const WINDOW_RADIUS = 24;
const CONTENT_INSET = 10;
const CONTENT_STROKE_WIDTH = 1;
const CONTENT_RADIUS = Math.max(0, WINDOW_RADIUS - CONTENT_INSET);
// Electron hiddenInset: 11px top margin and 14px native controls.
const MACOS_CONTROLS_CENTER_Y = 11 + 14 / 2;
const HEADER_PADDING_TOP = 4;
const HEADER_TITLE_LINE_HEIGHT = 24;
/** Browser Viewer dimensions in CSS pixels / native content points. */ const BROWSER_VIEWER_GEOMETRY = {
    aspectRatio: 16 / 9,
    contentInset: CONTENT_INSET,
    contentRadius: CONTENT_RADIUS,
    contentStrokeWidth: CONTENT_STROKE_WIDTH,
    // Align the tab inset stroke centre with the content corner tangent.
    tabInset: CONTENT_RADIUS - CONTENT_STROKE_WIDTH / 2,
    windowRadius: WINDOW_RADIUS,
    headerMinHeight: 52,
    tabHeight: 34,
    nativeTitleBarOverlayHeight: 44,
    macosControlsInset: 76,
    macosTitleOffsetY: MACOS_CONTROLS_CENTER_Y - CONTENT_INSET - HEADER_PADDING_TOP - HEADER_TITLE_LINE_HEIGHT / 2,
    otherControlsInset: 144,
    preferredViewportWidth: 1280,
    minWidth: 520,
    minHeight: 420,
    modalMargin: 16
};
// Initial projection only. Runtime layout measurement replaces this when ready.
const BROWSER_VIEWER_INITIAL_CHROME = {
    width: BROWSER_VIEWER_GEOMETRY.contentInset * 2,
    height: BROWSER_VIEWER_GEOMETRY.contentInset * 2 + BROWSER_VIEWER_GEOMETRY.headerMinHeight + BROWSER_VIEWER_GEOMETRY.tabHeight
};
const browserViewerHeight = (width, chrome)=>Math.max(0, width - chrome.width) / BROWSER_VIEWER_GEOMETRY.aspectRatio + chrome.height;
const browserViewerWidth = (height, chrome)=>Math.max(0, height - chrome.height) * BROWSER_VIEWER_GEOMETRY.aspectRatio + chrome.width;
/** Prefer a 1280×720 content viewport, then add the current UI chrome. */ const browserViewerPreferredSize = (chrome)=>({
        width: BROWSER_VIEWER_GEOMETRY.preferredViewportWidth + chrome.width,
        height: BROWSER_VIEWER_GEOMETRY.preferredViewportWidth / BROWSER_VIEWER_GEOMETRY.aspectRatio + chrome.height
    });
/** Smallest compatible pair; independent width/height minima would break the ratio. */ const browserViewerMinimumSize = (chrome)=>{
    const width = Math.ceil(Math.max(BROWSER_VIEWER_GEOMETRY.minWidth, browserViewerWidth(BROWSER_VIEWER_GEOMETRY.minHeight, chrome)));
    return {
        width,
        height: Math.round(browserViewerHeight(width, chrome))
    };
};
/** Fits the entire viewer, including chrome, within a finite available content area. */ const fitBrowserViewer = (preferredWidth, available, chrome)=>{
    const width = Math.max(0, Math.min(preferredWidth, available.width, browserViewerWidth(available.height, chrome)));
    return {
        width,
        height: browserViewerHeight(width, chrome)
    };
};

;

export { WINDOW_RADIUS, CONTENT_INSET, CONTENT_STROKE_WIDTH, CONTENT_RADIUS, MACOS_CONTROLS_CENTER_Y, HEADER_PADDING_TOP, HEADER_TITLE_LINE_HEIGHT, BROWSER_VIEWER_GEOMETRY, BROWSER_VIEWER_INITIAL_CHROME, browserViewerHeight, browserViewerWidth, browserViewerPreferredSize, browserViewerMinimumSize, fitBrowserViewer };
