import * as __wp_3801 from 'vscode-jsonrpc/node';



const isSessionEndWindow = (value)=>typeof value === 'object' && value !== null && 'on' in value && typeof value.on === 'function' && 'removeListener' in value && typeof value.removeListener === 'function';
class BaseDesktopPlatform {
    prepareStatusMenu() {}
    async resetLocalData() {}
    async start() {
        return this.platformSerialTask.run(async ()=>{
            if (this.quitRequested || this.sessionEnding) {
                throw new Error('The desktop platform cannot start while the application is quitting.');
            }
            if (this.connection) {
                return this.connection;
            }
            const configuration = this.desktopConfiguration;
            const configuredPlatform = configuration.platform;
            if (this.target !== configuredPlatform) {
                throw new Error(`Desktop bundle target ${this.target} cannot run as ${configuredPlatform}.`);
            }
            configuration.application.on('before-quit', this.handleBeforeQuit);
            if (configuredPlatform === 'win32') {
                configuration.application.on('browser-window-created', this.handleBrowserWindowCreated);
            }
            try {
                const connection = await this.startPlatformHost();
                this.connection = connection;
                return connection;
            } catch (error) {
                this.detachApplicationListeners();
                throw error;
            }
        });
    }
    async stop() {
        await this.platformSerialTask.run(async ()=>{
            if (!this.connection) {
                this.detachApplicationListeners();
                return;
            }
            try {
                await this.stopPlatformHost();
            } finally{
                this.connection = undefined;
                this.detachApplicationListeners();
            }
        });
    }
    /** Synchronous hook invoked when Windows notifies a top-level window that the session is ending. */ prepareForPlatformHostShutdown() {}
    detachApplicationListeners() {
        const application = this.desktopConfiguration.application;
        application.removeListener('before-quit', this.handleBeforeQuit);
        application.removeListener('browser-window-created', this.handleBrowserWindowCreated);
        for (const [window, listeners] of this.trackedSessionWindows){
            window.removeListener('session-end', listeners.onSessionEnd);
            window.removeListener('closed', listeners.onClosed);
        }
        this.trackedSessionWindows.clear();
    }
    async finishQuit() {
        try {
            await this.stop();
        } catch (error) {
            console.warn('[desktop] failed to stop the platform before quitting', error);
        } finally{
            // Electron can ignore a reentrant quit while it is still unwinding a prevented native
            // Command+Q request. Resume after the original request returns to the event loop.
            setImmediate(()=>{
                this.desktopConfiguration.application.quit();
            });
        }
    }
    constructor(){
        this.featureIds = [
            (/* inlined export .WellKnownFeatureId.Recording */"recording")
        ];
        this.quitRequested = false;
        this.sessionEnding = false;
        this.trackedSessionWindows = new Map();
        this.handleBrowserWindowCreated = (_event, window)=>{
            if (!isSessionEndWindow(window) || this.trackedSessionWindows.has(window)) {
                return;
            }
            const onSessionEnd = ()=>{
                this.handleSessionEnd();
            };
            const onClosed = ()=>{
                window.removeListener('session-end', onSessionEnd);
                window.removeListener('closed', onClosed);
                this.trackedSessionWindows.delete(window);
            };
            this.trackedSessionWindows.set(window, {
                onSessionEnd,
                onClosed
            });
            window.on('session-end', onSessionEnd);
            window.on('closed', onClosed);
        };
        this.handleSessionEnd = ()=>{
            if (this.sessionEnding) {
                return;
            }
            this.sessionEnding = true;
            this.prepareForPlatformHostShutdown();
            void this.stop().catch((error)=>{
                console.warn('[desktop] failed to stop the platform during session end', error);
            });
        };
        this.handleBeforeQuit = (event)=>{
            event.preventDefault();
            if (this.quitRequested) {
                return;
            }
            this.quitRequested = true;
            this.finishQuit();
        };
    }
}

// EXTERNAL MODULE: ../../node_modules/.pnpm/vscode-jsonrpc@9.0.1_patch__55f49e81d1c5940d6793cc24fe408ec3/node_modules/vscode-jsonrpc/lib/node/main.js
var node_main = __wp_3801;
;

export { isSessionEndWindow, BaseDesktopPlatform, node_main };
