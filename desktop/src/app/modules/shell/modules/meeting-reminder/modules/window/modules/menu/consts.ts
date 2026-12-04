
const MEETING_REMINDER_MENU_WIDTH = 228;
const MEETING_REMINDER_MENU_HEIGHT = 72;
const MEETING_REMINDER_MENU_MARGIN = 12;
const MEETING_REMINDER_MENU_READY_TIMEOUT_MS = 5000;
const MEETING_REMINDER_MENU_BACKDROP = {
    x: MEETING_REMINDER_MENU_MARGIN,
    y: MEETING_REMINDER_MENU_MARGIN,
    width: 204,
    height: 48
};
const MEETING_REMINDER_MENU_CORNER_RADIUS = 20;
const MEETING_REMINDER_MENU_WINDOW_OPTIONS = {
    acceptFirstMouse: true,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    backgroundColor: '#00000000',
    focusable: true,
    frame: false,
    fullscreenable: false,
    hasShadow: false,
    height: MEETING_REMINDER_MENU_HEIGHT,
    maximizable: false,
    minimizable: false,
    movable: false,
    resizable: false,
    show: false,
    skipTaskbar: true,
    transparent: true,
    type: 'panel',
    useContentSize: true,
    width: MEETING_REMINDER_MENU_WIDTH
};

;

export { MEETING_REMINDER_MENU_WIDTH, MEETING_REMINDER_MENU_HEIGHT, MEETING_REMINDER_MENU_MARGIN, MEETING_REMINDER_MENU_READY_TIMEOUT_MS, MEETING_REMINDER_MENU_BACKDROP, MEETING_REMINDER_MENU_CORNER_RADIUS, MEETING_REMINDER_MENU_WINDOW_OPTIONS };
