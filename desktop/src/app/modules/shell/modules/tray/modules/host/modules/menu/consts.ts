
const CHECK_FOR_UPDATES_ACTION_ID = 'check-for-updates';
const OPEN_DEBUG_PANEL_ACTION_ID = 'open-debug-panel';
const UPLOAD_LOCAL_LOGS_ACTION_ID = 'upload-local-logs';
const RESET_ALL_DATA_ACTION_ID = 'reset-all-data';
const OPEN_MAIN_ACTION_ID = 'open-main';
const OPEN_SETTINGS_ACTION_ID = 'open-settings';
const QUIT_ACTION_ID = 'quit';
const SELECT_DEVELOPMENT_ENVIRONMENT_ACTION_ID = 'select-environment:dev';
const SELECT_PRODUCTION_ENVIRONMENT_ACTION_ID = 'select-environment:prod';
const TOGGLE_QUICK_CHAT_ACTION_ID = 'toggle-quick-chat';
const ENGLISH_TRAY_MENU_COPY = {
    checkForUpdates: 'Check for Updates…',
    debugPanel: 'Debug Console',
    debugShortcutDescription: 'Press ⇧⌘D 5 times',
    uploadLocalLogs: 'Upload Local Logs…',
    uploadShortcutDescription: 'Press ⇧⌘F 5 times',
    resetAllData: 'Reset App',
    resetShortcutDescription: 'Press ⇧⌘C 5 times',
    developmentEnvironment: 'Dev',
    environment: 'Environment',
    offlineStatus: 'This Mac is offline',
    offlineStatusDetail: 'Not available for agent actions',
    onlineStatus: 'This Mac is online',
    onlineStatusDetail: 'Available for agent actions',
    openToday: 'Open Today',
    openTodayWindow: 'Open Today Window',
    productionEnvironment: 'Prod',
    quickChat: 'Quick Chat',
    quickChatChordDescription: (keys)=>`Hold ${keys}`,
    quickChatDoubleTapDescription: (modifier)=>`Tap ${modifier} twice`,
    quit: 'Quit',
    quitToday: 'Quit Today',
    settings: 'Settings',
    switchEnvironment: 'Switch Environment?',
    switchEnvironmentCancel: 'Cancel',
    switchEnvironmentConfirm: 'Switch & Relaunch',
    switchEnvironmentDetail: (environment)=>`Switching to ${environment} will sign you out and relaunch the app with the new backend.`
};
const CHINESE_TRAY_MENU_COPY = {
    checkForUpdates: '检查更新…',
    debugPanel: '调试面板',
    debugShortcutDescription: '连续按 5 次 ⇧⌘D',
    uploadLocalLogs: '上传本地日志…',
    uploadShortcutDescription: '连续按 5 次 ⇧⌘F',
    resetAllData: '重置 App',
    resetShortcutDescription: '连续按 5 次 ⇧⌘C',
    developmentEnvironment: '开发环境',
    environment: '环境',
    offlineStatus: '此 Mac 已离线',
    offlineStatusDetail: '无法执行助理操作',
    onlineStatus: '此 Mac 已在线',
    onlineStatusDetail: '可执行助理操作',
    openToday: '打开 Today',
    openTodayWindow: '打开 Today 窗口',
    productionEnvironment: '生产环境',
    quickChat: '快速聊天',
    quickChatChordDescription: (keys)=>`同时按住 ${keys}`,
    quickChatDoubleTapDescription: (modifier)=>`轻点两次 ${modifier}`,
    quit: '退出',
    quitToday: '退出 Today',
    settings: '设置',
    switchEnvironment: '切换环境？',
    switchEnvironmentCancel: '取消',
    switchEnvironmentConfirm: '切换并重启',
    switchEnvironmentDetail: (environment)=>`切换到${environment}将退出当前账号，并使用新后端重启应用。`
};
const ENGLISH_WINDOWS_TRAY_MENU_COPY = {
    ...ENGLISH_TRAY_MENU_COPY,
    debugShortcutDescription: 'Press Ctrl+Shift+D 5 times',
    uploadShortcutDescription: 'Press Ctrl+Shift+F 5 times',
    resetShortcutDescription: 'Press Ctrl+Shift+C 5 times',
    offlineStatus: 'This PC is offline',
    onlineStatus: 'This PC is online'
};
const CHINESE_WINDOWS_TRAY_MENU_COPY = {
    ...CHINESE_TRAY_MENU_COPY,
    debugShortcutDescription: '连续按 5 次 Ctrl+Shift+D',
    uploadShortcutDescription: '连续按 5 次 Ctrl+Shift+F',
    resetShortcutDescription: '连续按 5 次 Ctrl+Shift+C',
    offlineStatus: '此电脑已离线',
    onlineStatus: '此电脑已在线'
};
const TRADITIONAL_CHINESE_TRAY_MENU_COPY = {
    ...CHINESE_TRAY_MENU_COPY,
    checkForUpdates: '檢查更新…',
    offlineStatus: '此 Mac 已離線',
    offlineStatusDetail: '無法執行助理操作',
    onlineStatus: '此 Mac 已上線',
    onlineStatusDetail: '可執行助理操作',
    openToday: '開啟 Today',
    openTodayWindow: '開啟 Today 視窗',
    quickChat: '快速聊天',
    quickChatChordDescription: (keys)=>`同時按住 ${keys}`,
    quickChatDoubleTapDescription: (modifier)=>`輕點兩次 ${modifier}`,
    quit: '結束',
    quitToday: '結束 Today',
    settings: '設定'
};
const JAPANESE_TRAY_MENU_COPY = {
    ...ENGLISH_TRAY_MENU_COPY,
    checkForUpdates: 'アップデートを確認…',
    offlineStatus: 'この Mac はオフラインです',
    offlineStatusDetail: 'アシスタントの操作を実行できません',
    onlineStatus: 'この Mac はオンラインです',
    onlineStatusDetail: 'アシスタントの操作を実行できます',
    openToday: 'Today を開く',
    openTodayWindow: 'Today のウインドウを開く',
    quickChat: 'クイックチャット',
    quickChatChordDescription: (keys)=>`${keys} を同時に押し続ける`,
    quickChatDoubleTapDescription: (modifier)=>`${modifier} を 2 回押す`,
    quit: '終了',
    quitToday: 'Today を終了',
    settings: '設定'
};
const TRADITIONAL_CHINESE_WINDOWS_TRAY_MENU_COPY = {
    ...TRADITIONAL_CHINESE_TRAY_MENU_COPY,
    debugShortcutDescription: CHINESE_WINDOWS_TRAY_MENU_COPY.debugShortcutDescription,
    uploadShortcutDescription: CHINESE_WINDOWS_TRAY_MENU_COPY.uploadShortcutDescription,
    resetShortcutDescription: CHINESE_WINDOWS_TRAY_MENU_COPY.resetShortcutDescription,
    offlineStatus: '此電腦已離線',
    onlineStatus: '此電腦已上線'
};
const JAPANESE_WINDOWS_TRAY_MENU_COPY = {
    ...JAPANESE_TRAY_MENU_COPY,
    debugShortcutDescription: ENGLISH_WINDOWS_TRAY_MENU_COPY.debugShortcutDescription,
    uploadShortcutDescription: ENGLISH_WINDOWS_TRAY_MENU_COPY.uploadShortcutDescription,
    resetShortcutDescription: ENGLISH_WINDOWS_TRAY_MENU_COPY.resetShortcutDescription,
    offlineStatus: 'この PC はオフラインです',
    onlineStatus: 'この PC はオンラインです'
};

;

export { CHECK_FOR_UPDATES_ACTION_ID, OPEN_DEBUG_PANEL_ACTION_ID, UPLOAD_LOCAL_LOGS_ACTION_ID, RESET_ALL_DATA_ACTION_ID, OPEN_MAIN_ACTION_ID, OPEN_SETTINGS_ACTION_ID, QUIT_ACTION_ID, SELECT_DEVELOPMENT_ENVIRONMENT_ACTION_ID, SELECT_PRODUCTION_ENVIRONMENT_ACTION_ID, TOGGLE_QUICK_CHAT_ACTION_ID, ENGLISH_TRAY_MENU_COPY, CHINESE_TRAY_MENU_COPY, ENGLISH_WINDOWS_TRAY_MENU_COPY, CHINESE_WINDOWS_TRAY_MENU_COPY, TRADITIONAL_CHINESE_TRAY_MENU_COPY, JAPANESE_TRAY_MENU_COPY, TRADITIONAL_CHINESE_WINDOWS_TRAY_MENU_COPY, JAPANESE_WINDOWS_TRAY_MENU_COPY };
