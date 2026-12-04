import { DesktopConfiguration } from '../../../../../../../../../configuration/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellMeetingReminderMenuAnimation {
    show(window, onFailure) {
        this.cancel(window);
        if (window.isDestroyed() || this.configuration.platform === 'linux') {
            return;
        }
        if (this.prefersReducedMotion()) {
            try {
                window.setOpacity(1);
            } catch  {
                onFailure?.();
            }
            return;
        }
        this.animate(window, 0, 1, (/* inlined export .MEETING_REMINDER_MENU_ENTER_DURATION_MS */120), undefined, onFailure);
    }
    hide(window, onComplete) {
        this.cancel(window);
        if (window.isDestroyed() || this.configuration.platform === 'linux') {
            onComplete();
            return;
        }
        let opacity;
        try {
            if (this.prefersReducedMotion()) {
                window.setOpacity(0);
            } else {
                opacity = window.getOpacity();
            }
        } catch  {
        // A failed native opacity read or write must not postpone the owner's teardown.
        }
        if (opacity === undefined || !Number.isFinite(opacity) || opacity <= 0) {
            onComplete();
            return;
        }
        this.animate(window, Math.min(opacity, 1), 0, (/* inlined export .MEETING_REMINDER_MENU_EXIT_DURATION_MS */80), onComplete);
    }
    cancel(window) {
        const animation = this.animations.get(window);
        if (!animation) {
            return;
        }
        this.animations.delete(window);
        clearTimeout(animation.timer);
        try {
            window.removeListener('closed', animation.onClosed);
        } catch  {
        // Cleanup is also safe after the native resource has already disappeared.
        }
    }
    prefersReducedMotion() {
        try {
            return external_electron_.systemPreferences.getAnimationSettings().prefersReducedMotion;
        } catch  {
            // Missing accessibility preferences use the immediate presentation path.
            return true;
        }
    }
    animate(window, from, to, duration, onComplete, onFailure) {
        const startedAt = performance.now();
        const animation = {
            onClosed: ()=>this.complete(window, animation),
            onComplete,
            timer: undefined
        };
        this.animations.set(window, animation);
        const fail = ()=>{
            if (to === 0) {
                this.complete(window, animation);
                return;
            }
            if (this.animations.get(window) !== animation) {
                return;
            }
            this.cancel(window);
            try {
                if (!window.isDestroyed()) {
                    window.setOpacity(1);
                }
            } catch  {
                // The owner must tear down a menu that cannot recover from its initial zero alpha.
                onFailure?.();
            }
        };
        const tick = ()=>{
            if (this.animations.get(window) !== animation) {
                return;
            }
            try {
                if (window.isDestroyed()) {
                    this.complete(window, animation);
                    return;
                }
                const elapsed = Math.max(0, performance.now() - startedAt);
                const progress = Math.min(elapsed / duration, 1);
                const eased = to === 1 ? 1 - (1 - progress) ** 3 : progress ** 3;
                window.setOpacity(from + (to - from) * eased);
                if (this.animations.get(window) !== animation) {
                    return;
                }
                if (progress === 1) {
                    this.complete(window, animation);
                    return;
                }
                animation.timer = setTimeout(tick, Math.min((/* inlined export .MEETING_REMINDER_MENU_ANIMATION_FRAME_MS */16), duration - elapsed));
                animation.timer.unref();
            } catch  {
                fail();
            }
        };
        try {
            window.on('closed', animation.onClosed);
        } catch  {
            fail();
            return;
        }
        tick();
    }
    complete(window, animation) {
        if (this.animations.get(window) !== animation) {
            return;
        }
        this.cancel(window);
        animation.onComplete?.();
    }
    constructor(){
        this.animations = new Map();
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellMeetingReminderMenuAnimation.prototype, "configuration", void 0);
ShellMeetingReminderMenuAnimation = __decorate([
    injectable()
], ShellMeetingReminderMenuAnimation);

;

export { ShellMeetingReminderMenuAnimation };
