import { RECORDING_CAPSULE_WINDOW_WIDTH } from './consts';
import { RECORDING_CAPSULE_WINDOW_HEIGHT } from './consts';
import { hasRecordingCapsuleWarning } from '../../../../../../../modules/recording-capsule-presentation';
import { clampRecordingCapsuleBounds } from './utils';
import { isRecordingCapsulePresentable } from '../../../../../../../modules/recording-capsule-presentation';
import { RECORDING_CAPSULE_WINDOW_OPTIONS } from './consts';
import { RECORDING_CAPSULE_SESSION_PARTITION } from './consts';
import { RECORDING_CAPSULE_STATE_CHANGED_CHANNEL } from '../../../../../../../modules/recording-capsule-api';
import { defaultRecordingCapsuleBounds } from './utils';
import { resolveRecordingCapsuleVisualPhase } from '../../../../../../../modules/recording-capsule-presentation';
import { RECORDING_CAPSULE_BACKDROP_CORNER_RADIUS } from './consts';
import { recordingCapsuleFrameFitsWorkArea } from './modules/frame-state/utils';
import { DesktopAssets } from '../../../../../assets/index';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { RecordingCapsuleFrameState } from './modules/frame-state/index';
import { ShellWindowChrome } from '../../../window-chrome/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';

















const COMPACT_LAYOUT = {
    width: RECORDING_CAPSULE_WINDOW_WIDTH,
    height: RECORDING_CAPSULE_WINDOW_HEIGHT,
    offsetX: 0,
    offsetY: 0,
    tooltipSide: 'right'
};
/** Renderer 只关心胶囊内缩与提示方向；窗口宽高变化不需要重新发布状态。 */ const isSameRendererLayout = (left, right)=>left.offsetX === right.offsetX && left.offsetY === right.offsetY && left.tooltipSide === right.tooltipSide;
const isSameLayout = (left, right)=>left.width === right.width && left.height === right.height && isSameRendererLayout(left, right);
class ShellRecordingCapsuleWindow {
    getState() {
        return this.state ? this.rendererState(this.state) : undefined;
    }
    setWarningSize(size) {
        const window = this.window;
        const state = this.state;
        if (!state || !hasRecordingCapsuleWarning(state) || !window || window.isDestroyed()) {
            return;
        }
        const width = Math.ceil(size.width);
        const height = Math.ceil(size.height);
        if (this.warningSize?.width === width && this.warningSize.height === height) {
            return;
        }
        this.warningSize = {
            width,
            height
        };
        this.requestLayout(window, state, true);
    }
    setLayout(layout) {
        const window = this.window;
        const state = this.state;
        if (!state || !window || window.isDestroyed() || !this.isPresentable(state)) {
            return;
        }
        const capsuleHeight = Math.round(layout.capsuleHeight);
        const tooltip = layout.tooltip ? {
            width: Math.ceil(layout.tooltip.width),
            height: Math.ceil(layout.tooltip.height)
        } : undefined;
        if (this.capsuleHeight === capsuleHeight && this.tooltipSize?.width === tooltip?.width && this.tooltipSize?.height === tooltip?.height) {
            return;
        }
        this.capsuleHeight = capsuleHeight;
        this.tooltipSize = tooltip;
        this.requestLayout(window, state, false);
    }
    /**
   * 拖动期间 Renderer 会隐藏提示并回报新布局；此时改窗口尺寸会打断拖动
   * （applyLayout 要 clearDrag），所以先记下，等指针松开再应用。
   */ requestLayout(window, state, alwaysPublish) {
        if (this.drag) {
            this.layoutDeferred = true;
            return;
        }
        const previousLayout = this.appliedLayout;
        this.layoutDeferred = false;
        this.applyLayout(window, state);
        // 只有翻转提示或内缩变化才需要 Renderer 重新摆放；高度回报本身来自 Renderer。
        if (alwaysPublish || !isSameRendererLayout(previousLayout, this.appliedLayout)) {
            this.publish(state);
        }
    }
    flushDeferredLayout() {
        const window = this.window;
        const state = this.state;
        if (!this.layoutDeferred || !window || window.isDestroyed() || !state) {
            this.layoutDeferred = false;
            return;
        }
        if (!this.isPresentable(state) || this.foreground) {
            this.layoutDeferred = false;
            return;
        }
        this.requestLayout(window, state, false);
    }
    pointerInteraction(phase) {
        const window = this.window;
        if (phase === 'cancel' || !window || window.isDestroyed() || !window.isVisible() || this.foreground || !this.isPresentable(this.state)) {
            this.clearDrag();
            this.flushDeferredLayout();
            return false;
        }
        if (phase === 'start') {
            this.clearDrag();
            this.drag = {
                origin: external_electron_.screen.getCursorScreenPoint(),
                bounds: window.getBounds(),
                startedAt: Date.now(),
                moved: false
            };
            return false;
        }
        const drag = this.drag;
        if (!drag) {
            return false;
        }
        const cursor = external_electron_.screen.getCursorScreenPoint();
        const deltaX = cursor.x - drag.origin.x;
        const deltaY = cursor.y - drag.origin.y;
        drag.moved ||= Math.hypot(deltaX, deltaY) >= (/* inlined export .RECORDING_CAPSULE_DRAG_THRESHOLD */6);
        if (drag.moved) {
            // A deliberate move supersedes the position held before an expansion clamp.
            this.compactAnchor = undefined;
            const { workArea } = external_electron_.screen.getDisplayNearestPoint(cursor);
            const bounds = clampRecordingCapsuleBounds({
                ...window.getBounds(),
                x: drag.bounds.x + deltaX,
                y: drag.bounds.y + deltaY
            }, workArea);
            window.setPosition(bounds.x, bounds.y);
        }
        if (phase === 'end') {
            this.clearDrag();
            this.flushDeferredLayout();
            return !drag.moved && Date.now() - drag.startedAt <= (/* inlined export .RECORDING_CAPSULE_CLICK_DURATION_MS */500);
        }
        return false;
    }
    async setForeground(foreground) {
        this.foreground = foreground;
        if (foreground) {
            this.clearDrag();
            this.hide();
            return;
        }
        await this.present();
    }
    async setAccount(snapshot) {
        this.account = snapshot.status === (/* inlined export .AccountStatus.SignedIn */"signed-in") ? {
            signedIn: true,
            avatarUrl: snapshot.user.avatarUrl,
            displayName: snapshot.user.displayName
        } : {
            signedIn: false
        };
        await this.present();
    }
    isTrustedSender(event) {
        const window = this.window;
        if (!window || window.isDestroyed()) {
            return false;
        }
        const { sender, senderFrame } = event;
        return sender === window.webContents && senderFrame === sender.mainFrame;
    }
    setRendererSubscribed(subscribed) {
        this.rendererSubscribed = subscribed;
        if (!subscribed) {
            return;
        }
        const state = this.state;
        if (state) {
            this.publish(state);
        }
    }
    async update(state) {
        const currentState = this.state;
        if (currentState && state.revision < currentState.revision) {
            return;
        }
        // Starting also represents native capture resumption. Keep that transition
        // compact even when no audio was captured before the pause or the renderer
        // reconnects while main is waiting for the microphone.
        const resuming = state.phase === (/* inlined export .RecordPhase.Starting */"starting") && (currentState?.phase === (/* inlined export .RecordPhase.Paused */"paused") || currentState?.resuming === true);
        this.state = resuming ? {
            ...state,
            resuming: true
        } : state;
        await this.present();
    }
    /** 只有录音中、已暂停与恢复启动可见；账号状态只影响头像，不影响显隐。 */ isPresentable(state) {
        return state !== undefined && isRecordingCapsulePresentable(state);
    }
    async present() {
        const state = this.state;
        if (!state) {
            return;
        }
        if (!this.isPresentable(state)) {
            this.clearDrag();
            this.hide();
            return;
        }
        if (this.foreground) {
            return;
        }
        try {
            const window = await this.ensureWindow();
            if (window.isDestroyed()) {
                return;
            }
            const latestState = this.state;
            if (!latestState) {
                return;
            }
            if (!this.isPresentable(latestState) || this.foreground) {
                this.hide();
                return;
            }
            if (!window.isVisible()) {
                this.restoreVisiblePosition(window);
            }
            // 录音中的音量快照约每 100ms 到一次；拖动期间不能借它改窗口尺寸，否则手势被清掉。
            if (this.drag) {
                this.layoutDeferred = true;
            } else {
                this.layoutDeferred = false;
                this.applyLayout(window, latestState);
            }
            if (!window.isVisible()) {
                const bounds = window.getBounds();
                window.setPosition(bounds.x, bounds.y);
                window.showInactive();
            }
            this.publish(latestState);
        } catch (error) {
            console.error('[desktop] failed to show the Recording capsule', error);
            this.close();
        }
    }
    hide() {
        const window = this.window;
        // A hidden capsule cannot be hovered; drop the tooltip expansion with it.
        this.tooltipSize = undefined;
        if (window && !window.isDestroyed() && window.isVisible()) {
            this.windowChrome.setCursor(window, false);
            window.hide();
        }
    }
    close() {
        this.clearDrag();
        const window = this.window;
        if (window && !window.isDestroyed()) {
            this.windowChrome.setCursor(window, false);
            window.close();
        }
    }
    async createWindow() {
        const fallback = this.defaultBounds();
        let bounds = fallback;
        try {
            bounds = await this.frameState.restore(fallback);
        } catch (error) {
            console.error('[desktop] failed to restore the Recording capsule position', error);
        }
        // Older versions persisted horizontal status bars and the 56 × 84 capsule. Restore
        // their position, but the capture-only surface always has one fixed compact size.
        bounds = clampRecordingCapsuleBounds({
            ...bounds,
            width: RECORDING_CAPSULE_WINDOW_WIDTH,
            height: RECORDING_CAPSULE_WINDOW_HEIGHT
        }, external_electron_.screen.getDisplayMatching(bounds).workArea);
        const window = new external_electron_.BrowserWindow({
            ...RECORDING_CAPSULE_WINDOW_OPTIONS,
            ...bounds,
            // AppKit needs a key-capable panel to deliver the first background mouse gesture.
            // Main-surface presence is tracked separately from this utility window's focus.
            focusable: this.configuration.platform === 'darwin',
            webPreferences: {
                contextIsolation: true,
                nodeIntegration: false,
                partition: RECORDING_CAPSULE_SESSION_PARTITION,
                preload: this.assets.recordingCapsulePreloadPath,
                sandbox: true,
                spellcheck: false,
                webSecurity: true,
                webviewTag: false
            }
        });
        this.window = window;
        this.rendererSubscribed = false;
        this.windowChrome.setCursor(window, false);
        window.webContents.on('cursor-changed', (_event, type)=>{
            // Match meeting reminders: Electron's CSS pointer cursor is named "hand".
            this.windowChrome.setCursor(window, type === 'hand');
        });
        window.webContents.setWindowOpenHandler(()=>({
                action: 'deny'
            }));
        window.webContents.on('will-navigate', (event)=>{
            event.preventDefault();
        });
        window.on('closed', ()=>{
            if (this.window !== window) {
                return;
            }
            this.window = undefined;
            this.rendererSubscribed = false;
            this.drag = undefined;
            this.compactAnchor = undefined;
            this.warningSize = undefined;
            this.tooltipSize = undefined;
            this.capsuleHeight = undefined;
            this.appliedBackdropHeight = undefined;
            this.appliedLayout = COMPACT_LAYOUT;
        });
        try {
            this.applyBackdrop(window);
            await window.loadFile(this.assets.recordingCapsulePagePath);
        } catch (error) {
            if (!window.isDestroyed()) {
                this.windowChrome.setCursor(window, false);
                window.destroy();
            }
            throw new Error('The Recording capsule page could not be loaded.', {
                cause: error
            });
        }
        return window;
    }
    async ensureWindow() {
        const currentCreation = this.creation;
        if (currentCreation) {
            return await currentCreation;
        }
        const currentWindow = this.window;
        if (currentWindow && !currentWindow.isDestroyed()) {
            return currentWindow;
        }
        const creation = this.createWindow();
        this.creation = creation;
        try {
            return await creation;
        } finally{
            if (this.creation === creation) {
                this.creation = undefined;
            }
        }
    }
    publish(state) {
        const window = this.window;
        if (!this.rendererSubscribed || !window || window.isDestroyed() || !window.isVisible() || this.foreground || !this.isPresentable(state)) {
            return;
        }
        try {
            window.webContents.send(RECORDING_CAPSULE_STATE_CHANGED_CHANNEL, this.rendererState(state));
        } catch  {
            this.rendererSubscribed = false;
        }
    }
    defaultBounds() {
        const { workArea } = external_electron_.screen.getDisplayNearestPoint(external_electron_.screen.getCursorScreenPoint());
        return defaultRecordingCapsuleBounds(workArea);
    }
    /**
   * Expands the transparent window around the user's compact position for the no-sound
   * warning (below, or above while paused) and the hover tooltip (right, flipped left
   * when the display has no room). The capsule itself never moves.
   */ resolveLayout(state, compact, workArea) {
        const warning = hasRecordingCapsuleWarning(state);
        const warningWidth = this.warningSize?.width ?? (/* inlined export .RECORDING_CAPSULE_WARNING_WIDTH */320);
        const warningHeight = this.warningSize?.height ?? (/* inlined export .RECORDING_CAPSULE_WARNING_HEIGHT */104);
        const tooltip = this.tooltipSize;
        let width = RECORDING_CAPSULE_WINDOW_WIDTH;
        let height = RECORDING_CAPSULE_WINDOW_HEIGHT;
        let offsetX = 0;
        let offsetY = 0;
        let tooltipSide = 'right';
        if (warning) {
            height += (/* inlined export .RECORDING_CAPSULE_WARNING_GAP */8) + warningHeight;
            if (state.phase === (/* inlined export .RecordPhase.Paused */"paused")) {
                offsetY = warningHeight + (/* inlined export .RECORDING_CAPSULE_WARNING_GAP */8);
            }
        }
        if (tooltip) {
            const needed = (/* inlined export .RECORDING_CAPSULE_WINDOW_MARGIN */8) + (/* inlined export .RECORDING_CAPSULE_WIDTH */30) + (/* inlined export .RECORDING_CAPSULE_TOOLTIP_GAP */8) + tooltip.width + (/* inlined export .RECORDING_CAPSULE_WINDOW_MARGIN */8);
            const fitsRight = compact.x + needed <= workArea.x + workArea.width;
            const fitsLeft = compact.x + RECORDING_CAPSULE_WINDOW_WIDTH - needed >= workArea.x;
            if (!fitsRight && fitsLeft) {
                tooltipSide = 'left';
                offsetX = needed - RECORDING_CAPSULE_WINDOW_WIDTH;
            }
            width = Math.max(width, needed);
        }
        if (warning) {
            width = Math.max(width, offsetX + warningWidth + (/* inlined export .RECORDING_CAPSULE_WINDOW_MARGIN */8) * 2);
        }
        return {
            width,
            height,
            offsetX,
            offsetY,
            tooltipSide
        };
    }
    applyLayout(window, state) {
        const current = window.getBounds();
        const currentCompact = this.compactBounds(current);
        const anchor = this.compactAnchor ?? currentCompact;
        const { workArea } = external_electron_.screen.getDisplayMatching(anchor);
        const layout = this.resolveLayout(state, anchor, workArea);
        const expanded = !isSameLayout(layout, COMPACT_LAYOUT);
        if (isSameLayout(layout, this.appliedLayout)) {
            // Height reports during the grow animation only move the native backdrop; ordinary
            // level updates must not touch AppKit at all.
            if (this.resolveBackdropHeight() !== this.appliedBackdropHeight) {
                this.applyBackdrop(window);
            }
            return;
        }
        this.clearDrag();
        if (expanded && !this.compactAnchor) {
            this.compactAnchor = currentCompact;
        }
        const bounds = clampRecordingCapsuleBounds({
            x: anchor.x - layout.offsetX,
            y: anchor.y - layout.offsetY,
            width: layout.width,
            height: layout.height
        }, workArea);
        if (!expanded) {
            this.compactAnchor = undefined;
            this.warningSize = undefined;
        }
        this.appliedLayout = layout;
        window.setBounds(bounds, false);
        // AppKit's backdrop frame is relative to the native content size.
        this.applyBackdrop(window);
    }
    rendererState(state) {
        const { offsetX, offsetY, tooltipSide } = this.appliedLayout;
        const renderer = {
            ...state,
            ...offsetY ? {
                warningOffsetY: offsetY
            } : {},
            ...offsetX ? {
                capsuleOffsetX: offsetX
            } : {},
            ...tooltipSide === 'left' ? {
                tooltipSide
            } : {},
            ...this.account.avatarUrl ? {
                avatarUrl: this.account.avatarUrl
            } : {},
            ...this.account.displayName ? {
                displayName: this.account.displayName
            } : {}
        };
        return renderer;
    }
    compactBounds(bounds) {
        return {
            x: bounds.x + this.appliedLayout.offsetX,
            y: bounds.y + this.appliedLayout.offsetY,
            width: RECORDING_CAPSULE_WINDOW_WIDTH,
            height: RECORDING_CAPSULE_WINDOW_HEIGHT
        };
    }
    resolveBackdropHeight() {
        if (this.capsuleHeight !== undefined) {
            return this.capsuleHeight;
        }
        return resolveRecordingCapsuleVisualPhase(this.state) === 'idle' ? (/* inlined export .RECORDING_CAPSULE_IDLE_HEIGHT */60) : (/* inlined export .RECORDING_CAPSULE_ACTIVE_HEIGHT */76);
    }
    applyBackdrop(window) {
        const height = this.resolveBackdropHeight();
        // AppKit 的背板以内容高度为基准，窗口尺寸变化后即使矩形相同也要重新应用。
        this.appliedBackdropHeight = height;
        try {
            this.windowChrome.applyRoundedBackdrops(window, [
                {
                    x: (/* inlined export .RECORDING_CAPSULE_WINDOW_MARGIN */8) + this.appliedLayout.offsetX,
                    y: (/* inlined export .RECORDING_CAPSULE_WINDOW_MARGIN */8) + this.appliedLayout.offsetY,
                    width: (/* inlined export .RECORDING_CAPSULE_WIDTH */30),
                    height,
                    cornerRadius: RECORDING_CAPSULE_BACKDROP_CORNER_RADIUS
                }
            ]);
        } catch (error) {
            console.error('[desktop] failed to apply the Recording capsule backdrop', error);
        }
    }
    clearDrag() {
        const drag = this.drag;
        const window = this.window;
        this.drag = undefined;
        if (drag?.moved && window && !window.isDestroyed()) {
            this.saveFrame(this.compactBounds(window.getBounds()));
        }
    }
    restoreVisiblePosition(window) {
        const bounds = window.getBounds();
        const fits = external_electron_.screen.getAllDisplays().some(({ workArea })=>recordingCapsuleFrameFitsWorkArea(bounds, workArea));
        if (fits) {
            return;
        }
        // A removed display or off-screen saved position resets to the default top-center
        // position, instead of turning an unreachable edge into a new user position.
        const fallback = this.defaultBounds();
        window.setBounds(fallback, false);
        this.compactAnchor = undefined;
        this.appliedLayout = COMPACT_LAYOUT;
        if (bounds.width !== fallback.width || bounds.height !== fallback.height) {
            this.applyBackdrop(window);
        }
        this.saveFrame(fallback);
    }
    async saveFrame(bounds) {
        try {
            await this.frameState.save({
                ...bounds,
                width: RECORDING_CAPSULE_WINDOW_WIDTH,
                height: RECORDING_CAPSULE_WINDOW_HEIGHT
            });
        } catch (error) {
            console.error('[desktop] failed to save the Recording capsule position', error);
        }
    }
    constructor(){
        this.rendererSubscribed = false;
        this.account = {
            signedIn: false
        };
        this.foreground = false;
        this.appliedLayout = COMPACT_LAYOUT;
        /** A layout change that arrived mid-drag; applied once the pointer is released. */ this.layoutDeferred = false;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellRecordingCapsuleWindow.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellRecordingCapsuleWindow.prototype, "configuration", void 0);
__decorate([
    inject(RecordingCapsuleFrameState),
    __metadata("design:type", typeof RecordingCapsuleFrameState === "undefined" ? Object : RecordingCapsuleFrameState)
], ShellRecordingCapsuleWindow.prototype, "frameState", void 0);
__decorate([
    inject(ShellWindowChrome),
    __metadata("design:type", typeof ShellWindowChrome === "undefined" ? Object : ShellWindowChrome)
], ShellRecordingCapsuleWindow.prototype, "windowChrome", void 0);
ShellRecordingCapsuleWindow = __decorate([
    injectable()
], ShellRecordingCapsuleWindow);

;

export { COMPACT_LAYOUT, isSameRendererLayout, isSameLayout, ShellRecordingCapsuleWindow };
