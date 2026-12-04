import { SPLIT_MIN_WIDTH_PX } from '../../../../../../../../../../packages/opal-shell-geometry/src/consts';



/**
 * The Windows and Linux window as it opens for sign-in: at least the shell's
 * split minimum wide. Signing in lowers the minimum to the user minimum below.
 */ const MAIN_WINDOW_INITIAL_LAYOUT = {
    height: 700,
    minHeight: 600,
    minWidth: SPLIT_MIN_WIDTH_PX,
    width: 900
};
const MACOS_MAIN_WINDOW_INITIAL_LAYOUT = {
    ...MAIN_WINDOW_INITIAL_LAYOUT,
    maximizable: false,
    maxHeight: 700,
    maxWidth: 900,
    minHeight: 700,
    minWidth: 900,
    resizable: false
};
const MAIN_WINDOW_FIXED_CONTENT_SIZE = {
    height: 700,
    width: 900
};
const MAIN_WINDOW_RESIZABLE_CONTENT_SIZE = {
    height: 800,
    width: 1200
};
/**
 * 「视作无上限」的显式最大尺寸。
 *
 * 不能用 `setMaximumSize(0, 0)` 表达"清除上限"：macOS + `useContentSize: true`
 * 下它不会清掉 AppKit 的 `contentMaxSize`，旧上限（登录窗的 900x700）残留。
 * 程序性 `setContentSize` 绕过约束检查，所以登录后一切正常；用户**首次拖拽**
 * 时 AppKit 实时钳制生效，窗口瞬间被压回旧上限且再也拖不大（实测：Electron 43
 * 最小复现，构造期锁与 setter 锁两种来源的旧上限都清不掉，显式大值则正常）。
 * Electron 自身账本会把 (0, 0) 记成"无上限"，与 AppKit 真实状态脱钩，
 * `getMaximumSize()` 因此说谎——诊断时不要信它。
 */ const MAIN_WINDOW_UNBOUNDED_MAXIMUM_SIZE = {
    height: 100000,
    width: 100000
};
/** Floor of the signed-in macOS profile on a small display: both panes still fit. */ const MAIN_WINDOW_RESIZABLE_MINIMUM_SIZE = {
    height: 600,
    width: SPLIT_MIN_WIDTH_PX
};
/**
 * Smallest content size a user may drag the signed-in main window to, on every
 * platform. Narrower than the profile floor above so the window can shrink to
 * the chat pane alone; Web resolves its side panel closed below the split
 * minimum.
 */ const MAIN_WINDOW_USER_MINIMUM_SIZE = {
    height: 600,
    width: (/* inlined export .NATIVE_COLLAPSED_WINDOW_MIN_WIDTH_PX */450)
};
const MAIN_WINDOW_WORK_AREA_INSET = 40;

;

export { MAIN_WINDOW_INITIAL_LAYOUT, MACOS_MAIN_WINDOW_INITIAL_LAYOUT, MAIN_WINDOW_FIXED_CONTENT_SIZE, MAIN_WINDOW_RESIZABLE_CONTENT_SIZE, MAIN_WINDOW_UNBOUNDED_MAXIMUM_SIZE, MAIN_WINDOW_RESIZABLE_MINIMUM_SIZE, MAIN_WINDOW_USER_MINIMUM_SIZE, MAIN_WINDOW_WORK_AREA_INSET };
