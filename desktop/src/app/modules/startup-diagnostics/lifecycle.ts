import { __decorate } from 'tslib';
import { injectable } from 'inversify';




class DesktopStartupLifecycle {
    onHiddenBeforeReady(listener) {
        if (this.hidden) {
            listener();
        } else {
            this.hiddenListeners.add(listener);
        }
        return ()=>{
            this.hiddenListeners.delete(listener);
        };
    }
    onStartupPageFailed(listener) {
        if (this.startupPageFailed) {
            listener();
        } else {
            this.startupPageFailureListeners.add(listener);
        }
        return ()=>{
            this.startupPageFailureListeners.delete(listener);
        };
    }
    notifyHiddenBeforeReady() {
        if (this.hidden) {
            return;
        }
        this.hidden = true;
        for (const listener of this.hiddenListeners){
            try {
                listener();
            } catch  {
            // A best-effort telemetry consumer must not interfere with window lifecycle.
            }
        }
        this.hiddenListeners.clear();
    }
    notifyStartupPageFailed() {
        if (this.startupPageFailed) {
            return;
        }
        this.startupPageFailed = true;
        for (const listener of this.startupPageFailureListeners){
            try {
                listener();
            } catch  {
            // A best-effort telemetry consumer must not interfere with error-page handling.
            }
        }
        this.startupPageFailureListeners.clear();
    }
    constructor(){
        this.hiddenListeners = new Set();
        this.startupPageFailureListeners = new Set();
        this.hidden = false;
        this.startupPageFailed = false;
    }
}
DesktopStartupLifecycle = __decorate([
    injectable()
], DesktopStartupLifecycle);

;

export { DesktopStartupLifecycle };
