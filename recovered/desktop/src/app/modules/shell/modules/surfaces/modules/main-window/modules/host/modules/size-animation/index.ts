import { resolveSurfaceFrameSize } from '../../../../../../utils';
import { resolveAnchoredOrigin } from './utils';
import { SIZE_ANIMATION_FRAME_INTERVAL_MS } from './consts';
import { clampContentLength } from './utils';
import { MAIN_WINDOW_USER_MINIMUM_SIZE } from '../../consts';
import { spring } from 'motion-dom';
import * as external_electron_ from 'electron';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';












const createSpringSampler = (transition, start, target)=>{
    const createAxis = (from, to)=>{
        if (transition.kind === (/* inlined export .SurfaceTransitionKind.Spring */"spring")) {
            return spring({
                damping: transition.damping,
                keyframes: [
                    from,
                    to
                ],
                mass: transition.mass,
                stiffness: transition.stiffness,
                velocity: 0
            });
        }
        return spring({
            bounce: transition.bounce,
            keyframes: [
                from,
                to
            ],
            velocity: 0,
            visualDuration: transition.visualDuration
        });
    };
    const width = createAxis(start.width, target.width);
    const height = createAxis(start.height, target.height);
    return (elapsedMs)=>{
        const widthState = width.next(elapsedMs);
        const heightState = height.next(elapsedMs);
        return {
            done: widthState.done && heightState.done,
            frame: {
                height: heightState.value,
                width: widthState.value
            }
        };
    };
};
class ShellMainWindowSizeAnimation {
    animate(window, params) {
        this.cancel(window, 'superseded');
        const [startWidth, startHeight] = window.getContentSize();
        if (startWidth === undefined || startHeight === undefined) {
            return Promise.resolve('unavailable');
        }
        const startBounds = window.getBounds();
        const [frameWidth, frameHeight] = resolveSurfaceFrameSize(window.getSize(), window.getContentSize());
        const start = {
            height: startHeight,
            width: startWidth
        };
        const target = this.resolveTarget(window, params, start);
        const anchorX = params.anchorX ?? (/* inlined export .SurfaceResizeAnchor.Start */"start");
        const anchorY = params.anchorY ?? (/* inlined export .SurfaceResizeAnchor.Start */"start");
        const applyFrame = (frame)=>{
            const width = Math.max(1, Math.round(frame.width)) + frameWidth;
            const height = Math.max(1, Math.round(frame.height)) + frameHeight;
            window.setBounds({
                height,
                width,
                x: resolveAnchoredOrigin(startBounds.x, startBounds.width, width, anchorX),
                y: resolveAnchoredOrigin(startBounds.y, startBounds.height, height, anchorY)
            });
        };
        if (params.transition.kind === (/* inlined export .SurfaceTransitionKind.Immediate */"immediate")) {
            applyFrame(target);
            return Promise.resolve('settled');
        }
        const sample = createSpringSampler(params.transition, start, target);
        window.setViewOverscan({
            height: Math.max(start.height, target.height),
            width: Math.max(start.width, target.width)
        });
        return new Promise((resolve)=>{
            let timer;
            const startTime = performance.now();
            const finish = (result)=>{
                if (timer !== undefined) {
                    clearTimeout(timer);
                }
                if (this.active?.finish === finish) {
                    this.active = undefined;
                }
                if (!window.isDestroyed()) {
                    window.setViewOverscan(null);
                }
                resolve(result);
            };
            const step = ()=>{
                timer = undefined;
                if (window.isDestroyed()) {
                    finish('unavailable');
                    return;
                }
                const elapsedMs = performance.now() - startTime;
                const { done, frame } = sample(elapsedMs);
                if (done || elapsedMs >= (/* inlined export .SIZE_ANIMATION_MAXIMUM_DURATION_MS */10000)) {
                    applyFrame(target);
                    finish('settled');
                    return;
                }
                applyFrame(frame);
                timer = setTimeout(step, SIZE_ANIMATION_FRAME_INTERVAL_MS);
            };
            this.active = {
                finish,
                window
            };
            step();
        });
    }
    /**
   * Holds the web view at least the prepared size ahead of a resize, so the
   * renderer can paint what a growing frame will reveal before it moves.
   */ prepare(window, params) {
        const [width = 0, height = 0] = window.getContentSize();
        const target = this.resolveTarget(window, params, {
            height,
            width
        });
        window.setViewOverscan({
            height: Math.max(height, target.height),
            width: Math.max(width, target.width)
        });
    }
    /** Returns a prepared web view to the frame's size unless a resize is holding it. */ release(window) {
        if (this.active?.window === window || window.isDestroyed()) {
            return;
        }
        window.setViewOverscan(null);
    }
    /** Stops the running resize of `window` where it stands. */ cancel(window, result) {
        const active = this.active;
        if (!active || active.window !== window) {
            return;
        }
        active.finish(result);
    }
    /** Clamps requested content dimensions to the user minimum and the display's work area. */ resolveTarget(window, params, start) {
        const [frameWidth, frameHeight] = resolveSurfaceFrameSize(window.getSize(), window.getContentSize());
        const workArea = external_electron_.screen.getDisplayMatching(window.getBounds()).workAreaSize;
        return {
            height: clampContentLength(params.height, start.height, MAIN_WINDOW_USER_MINIMUM_SIZE.height, Math.floor(workArea.height - (/* inlined export .SURFACE_WORK_AREA_MARGIN */40) - frameHeight)),
            width: clampContentLength(params.width, start.width, MAIN_WINDOW_USER_MINIMUM_SIZE.width, Math.floor(workArea.width - (/* inlined export .SURFACE_WORK_AREA_MARGIN */40) - frameWidth))
        };
    }
}
ShellMainWindowSizeAnimation = __decorate([
    injectable()
], ShellMainWindowSizeAnimation);

;

export { createSpringSampler, ShellMainWindowSizeAnimation };
