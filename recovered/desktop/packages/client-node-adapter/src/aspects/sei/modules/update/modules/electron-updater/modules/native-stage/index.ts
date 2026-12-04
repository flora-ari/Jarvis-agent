import * as external_electron_ from 'electron';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class ElectronUpdateNativeStage {
    observeExplicitRestart(observer) {
        this.restartObserver = observer;
        if (this.active) {
            this.notifyRestart('waiting_for_native_at');
        }
    }
    clearRestartObserver() {
        this.restartObserver = undefined;
    }
    notifyRestart(stage) {
        try {
            this.restartObserver?.(stage);
        } catch  {
        // Observers cannot affect the native event that initiated them.
        }
    }
    start() {
        this.stopping = false;
        if (process.platform !== 'darwin' || this.observing) {
            return;
        }
        external_electron_.autoUpdater.on('checking-for-update', this.onChecking);
        external_electron_.autoUpdater.on('update-downloaded', this.onDownloaded);
        external_electron_.autoUpdater.on('before-quit-for-update', this.onNativeQuitForUpdate);
        external_electron_.autoUpdater.on('update-not-available', this.onAborted);
        external_electron_.autoUpdater.on('error', this.onAborted);
        this.observing = true;
    }
    expectStage() {
        if (process.platform === 'darwin' && this.observing) {
            this.active = true;
        }
    }
    stop() {
        this.clearRestartObserver();
        this.stopping = true;
        if (!this.active) {
            this.detach();
        }
    }
    async waitForIdle() {
        if (!this.active) {
            return;
        }
        await new Promise((resolve, reject)=>{
            const onIdle = ()=>{
                clearTimeout(timeout);
                this.idleListeners.delete(onIdle);
                resolve();
            };
            const timeout = setTimeout(()=>{
                this.idleListeners.delete(onIdle);
                reject(new Error('The native application update did not finish staging in time.'));
            }, (/* inlined export .NATIVE_UPDATE_STAGE_TIMEOUT_MS */30000));
            this.idleListeners.add(onIdle);
        });
    }
    detach() {
        if (!this.observing) {
            return;
        }
        external_electron_.autoUpdater.off('checking-for-update', this.onChecking);
        external_electron_.autoUpdater.off('update-downloaded', this.onDownloaded);
        external_electron_.autoUpdater.off('before-quit-for-update', this.onNativeQuitForUpdate);
        external_electron_.autoUpdater.off('update-not-available', this.onAborted);
        external_electron_.autoUpdater.off('error', this.onAborted);
        this.observing = false;
    }
    constructor(){
        this.active = false;
        this.onNativeQuitForUpdate = ()=>{
            this.notifyRestart('native_handoff_at');
            this.clearRestartObserver();
        };
        this.onDownloaded = ()=>{
            this.notifyRestart('native_staged_at');
            this.onSettled();
        };
        this.onAborted = ()=>{
            this.clearRestartObserver();
            this.onSettled();
        };
        this.observing = false;
        this.stopping = false;
        this.idleListeners = new Set();
        this.onChecking = ()=>{
            this.active = true;
        };
        this.onSettled = ()=>{
            this.active = false;
            for (const listener of this.idleListeners){
                listener();
            }
            if (this.stopping) {
                this.detach();
            }
        };
    }
}
ElectronUpdateNativeStage = __decorate([
    injectable()
], ElectronUpdateNativeStage);

;

export { ElectronUpdateNativeStage };
