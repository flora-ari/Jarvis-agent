
// ---------------------------------------------------------------------------
// Browser breakpoint
//
// A browser shows the desktop shell (chat and side panel) from this width and
// the narrow shell (tabs) below it. Desktop client windows always use the
// desktop shell, whatever their width.
// ---------------------------------------------------------------------------
const OPAL_SHELL_NARROW_MAX_WIDTH_PX = 800;
const OPAL_SHELL_DESKTOP_MIN_WIDTH_PX = (/* unused pure expression or super */ null && (OPAL_SHELL_NARROW_MAX_WIDTH_PX + 1)) // 801
;
const OPAL_SHELL_DESKTOP_MEDIA_QUERY = (/* unused pure expression or super */ null && (`(min-width: ${OPAL_SHELL_DESKTOP_MIN_WIDTH_PX}px)`));
const isDesktopOpalShellWidth = (viewportWidth)=>viewportWidth >= OPAL_SHELL_DESKTOP_MIN_WIDTH_PX;
// ---------------------------------------------------------------------------
// Split bounds
//
// The only bounds a split has, the same on every platform. The desktop host
// sizes its windows from the same values.
// Everything else in this block is derived; the trailing comment on each
// derived value is what it currently evaluates to. See README.md, "Geometry".
// ---------------------------------------------------------------------------
/**
 * Comfortable minimum of the chat pane. The default split never goes below it,
 * but an allocation may compress it to half the window (see
 * `OpalShellLayout.effectiveChatMin`).
 */ const CHAT_MIN_PX = 420;
/**
 * Comfortable minimum of the workspace pane, its 6 px gaps included. Like the
 * chat minimum, an allocation may compress it to half the window.
 */ const PANE_MIN_PX = 480;
/**
 * The chat pane's share of the window stays within 30–70 %, and so does the
 * workspace pane's. It bounds the persisted ratio as well as every allocation,
 * and it contains 50 %, so an even split is always allowed.
 */ const CHAT_MIN_RATIO = (/* unused pure expression or super */ null && (3 / 10));
const CHAT_MAX_RATIO = (/* unused pure expression or super */ null && (7 / 10));
/**
 * The chat share before the user moves the divider: an even split. Like a
 * stored ratio it is only a preference; every allocation resolves it to the
 * legal width at the current window size, and 50 % is always within bounds.
 * It is never persisted.
 */ const DEFAULT_CHAT_RATIO = (/* unused pure expression or super */ null && (1 / 2));
/**
 * Narrowest window that may show the side panel: twice the narrower minimum,
 * so the effective minimums below leave exactly one split there, an even one.
 * An expand from a narrower window grows it to this width and lands on that
 * forced even split; every pixel wider frees half a pixel of divider travel on
 * each side. Below it a native desktop window resolves the side panel closed.
 * Derived: 2 × min(420, 480).
 */ const SPLIT_MIN_WIDTH_PX = 2 * Math.min(CHAT_MIN_PX, PANE_MIN_PX) // 840
;
// No pane minimum exceeds half the window: the effective minimum of each pane
// is min(its comfortable minimum, W / 2). That single rule keeps an even split
// reachable at every width, and it is also what a window too narrow for both
// minimums falls back to: the wider minimum yields first, down to half, and
// below twice the narrower minimum both panes are exactly half.
/**
 * Narrowest window at which neither minimum is compressed, so every width from
 * here up keeps both comfortable minimums. Derived: 2 × max(420, 480).
 */ const UNCOMPRESSED_SPLIT_MIN_WIDTH_PX = (/* unused pure expression or super */ null && (2 * Math.max(CHAT_MIN_PX, PANE_MIN_PX))) // 960
;
/**
 * Most any pane minimum is compressed in a window that may show the side panel
 * (at least `SPLIT_MIN_WIDTH_PX`): the wider minimum down to half the split
 * minimum. Derived: max(420, 480) − 840 / 2.
 */ const OPEN_SPLIT_MAX_COMPRESSION_PX = (/* unused pure expression or super */ null && (Math.max(0, Math.max(CHAT_MIN_PX, PANE_MIN_PX) - SPLIT_MIN_WIDTH_PX / 2))) // 60
;
// Extremes of an open split that is actually shown. Desktop windows never show
// an open side panel below the split minimum; they resolve it closed. Only a
// browser between the
// 801 px desktop breakpoint and the split minimum does, where both minimums are
// compressed to half the window.
/** Narrowest chat pane of any open split shown, at the desktop breakpoint. Derived: min(420, 801 / 2). */ const OPEN_SPLIT_NARROWEST_CHAT_PX = (/* unused pure expression or super */ null && (Math.min(CHAT_MIN_PX, OPAL_SHELL_DESKTOP_MIN_WIDTH_PX / 2))) // 400.5
;
/** Narrowest workspace pane of any open split shown, at the desktop breakpoint. Derived: min(480, 801 / 2). */ const OPEN_SPLIT_NARROWEST_PANE_PX = (/* unused pure expression or super */ null && (Math.min(PANE_MIN_PX, OPAL_SHELL_DESKTOP_MIN_WIDTH_PX / 2))) // 400.5
;
/**
 * Narrowest signed-in desktop window: the chat pane alone, which the desktop
 * host enforces as the window's user minimum on every platform. Wider than the chat minimum, so a
 * collapsed window never squeezes the chat pane.
 */ const NATIVE_COLLAPSED_WINDOW_MIN_WIDTH_PX = 450;
// ---------------------------------------------------------------------------
// Padding and gaps
//
// These live inside the panes. They never enter the split allocation above;
// they only place surfaces within the pane they belong to.
// ---------------------------------------------------------------------------
/**
 * Padding the native macOS window adds inside the chat pane, on its leading and
 * bottom edges, and on its trailing edge while the side panel is collapsed.
 * It never changes the pane geometry.
 */ const MACOS_CHAT_PADDING_PX = 4;
/**
 * Space between the workspace pane and the window on its top, right and
 * bottom. Its left edge sits flush against the chat surface on every platform.
 */ const PANE_GAPS = (/* unused pure expression or super */ null && ({
    bottom: 6,
    right: 6,
    top: 6
}));
/** Inset of the workspace pane's content surface inside its rounded card. */ const PANE_CONTENT_INSET_PX = 1;
// ---------------------------------------------------------------------------
// Chrome
//
// The chat's top-right controls and the sidebar toggle slot beside them.
// ---------------------------------------------------------------------------
const PANE_CHROME_ACTION_SIZE_PX = 32;
const PANE_CHROME_ACTION_GAP_PX = 8;
const CHAT_TOP_RIGHT_CONTROLS_DEFAULT_INSET_PX = 13;
const CHAT_TOP_RIGHT_CONTROLS_COLLAPSED_BASE_INSET_PX = 19;

;

export { OPAL_SHELL_NARROW_MAX_WIDTH_PX, OPAL_SHELL_DESKTOP_MIN_WIDTH_PX, OPAL_SHELL_DESKTOP_MEDIA_QUERY, isDesktopOpalShellWidth, CHAT_MIN_PX, PANE_MIN_PX, CHAT_MIN_RATIO, CHAT_MAX_RATIO, DEFAULT_CHAT_RATIO, SPLIT_MIN_WIDTH_PX, UNCOMPRESSED_SPLIT_MIN_WIDTH_PX, OPEN_SPLIT_MAX_COMPRESSION_PX, OPEN_SPLIT_NARROWEST_CHAT_PX, OPEN_SPLIT_NARROWEST_PANE_PX, NATIVE_COLLAPSED_WINDOW_MIN_WIDTH_PX, MACOS_CHAT_PADDING_PX, PANE_GAPS, PANE_CONTENT_INSET_PX, PANE_CHROME_ACTION_SIZE_PX, PANE_CHROME_ACTION_GAP_PX, CHAT_TOP_RIGHT_CONTROLS_DEFAULT_INSET_PX, CHAT_TOP_RIGHT_CONTROLS_COLLAPSED_BASE_INSET_PX };
