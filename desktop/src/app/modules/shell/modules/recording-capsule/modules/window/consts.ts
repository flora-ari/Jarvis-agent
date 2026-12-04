

const RECORDING_CAPSULE_SESSION_PARTITION = 'today-desktop-recording-capsule';
/** The visible 30 × 60 / 30 × 76 capsule keeps an 8px transparent margin for its CSS shadow. */ const RECORDING_CAPSULE_WINDOW_MARGIN = 8;
const RECORDING_CAPSULE_WINDOW_WIDTH = (/* inlined export .RECORDING_CAPSULE_WIDTH */30) + RECORDING_CAPSULE_WINDOW_MARGIN * 2;
/** The window keeps the tallest capsule height so the 480ms grow animation never clips. */ const RECORDING_CAPSULE_WINDOW_HEIGHT = (/* inlined export .RECORDING_CAPSULE_ACTIVE_HEIGHT */76) + RECORDING_CAPSULE_WINDOW_MARGIN * 2;
/**
 * 设计稿默认位置：水平居中、距屏幕顶部 95 px。工作区顶部已扣除约 25 px 菜单栏，
 * 这里以工作区为基准取 70 px，再减去阴影边距得到窗口 y。
 */ const RECORDING_CAPSULE_WINDOW_TOP_INSET = 70;
const RECORDING_CAPSULE_BACKDROP_CORNER_RADIUS = (/* inlined export .RECORDING_CAPSULE_CORNER_RADIUS */32);
const RECORDING_CAPSULE_WINDOW_OPTIONS = {
    acceptFirstMouse: true,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    backgroundColor: '#00000000',
    frame: false,
    fullscreenable: false,
    hasShadow: false,
    height: RECORDING_CAPSULE_WINDOW_HEIGHT,
    maximizable: false,
    minimizable: false,
    resizable: false,
    show: false,
    skipTaskbar: true,
    transparent: true,
    type: 'panel',
    useContentSize: true,
    width: RECORDING_CAPSULE_WINDOW_WIDTH
};

;

export { RECORDING_CAPSULE_SESSION_PARTITION, RECORDING_CAPSULE_WINDOW_MARGIN, RECORDING_CAPSULE_WINDOW_WIDTH, RECORDING_CAPSULE_WINDOW_HEIGHT, RECORDING_CAPSULE_WINDOW_TOP_INSET, RECORDING_CAPSULE_BACKDROP_CORNER_RADIUS, RECORDING_CAPSULE_WINDOW_OPTIONS };
