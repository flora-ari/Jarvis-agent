import * as external_electron_ from 'electron';



/**
 * The macOS main window: a `BaseWindow` whose web contents lives in a child
 * `WebContentsView` instead of filling the window, so the view can be held
 * larger than the frame while the frame animates. The view is clipped to the
 * frame and otherwise tracks its content size exactly.
 *
 * It keeps the `BrowserWindow` surface its consumers rely on: `webContents`,
 * `loadURL` / `loadFile`, and the application's `browser-window-created`,
 * `browser-window-focus` and `browser-window-blur` events, which Electron only
 * emits for `BrowserWindow` itself.
 */ const defineOverscanShellMainWindowFrame = ()=>class OverscanShellMainWindowFrame extends external_electron_.BaseWindow {
        constructor({ application, platform: _platform, webPreferences, ...options }){
            super(options), this.overscan = null, this.loadingAppearance = false;
            this.backgroundColor = options.backgroundColor ?? '#ffffff';
            this.view = new external_electron_.WebContentsView({
                webPreferences
            });
            if (options.backgroundColor) {
                this.view.setBackgroundColor(options.backgroundColor);
            }
            this.contentView.addChildView(this.view);
            this.layoutView();
            this.on('resize', ()=>{
                this.layoutView();
            });
            this.on('focus', ()=>{
                application.emit('browser-window-focus', new Event('browser-window-focus'), this);
            });
            this.on('blur', ()=>{
                application.emit('browser-window-blur', new Event('browser-window-blur'), this);
            });
            const webContents = this.view.webContents;
            // A view's web contents outlives its window unless closed explicitly. Defer
            // so every other `closed` listener can still detach from it first.
            this.on('closed', ()=>{
                setImmediate(()=>{
                    if (!webContents.isDestroyed()) {
                        webContents.close();
                    }
                });
            });
            application.emit('browser-window-created', new Event('browser-window-created'), this);
        }
        get webContents() {
            return this.view.webContents;
        }
        loadURL(url, options) {
            return this.webContents.loadURL(url, options);
        }
        loadFile(filePath, options) {
            return this.webContents.loadFile(filePath, options);
        }
        setLoadingAppearance(loading) {
            if (this.loadingAppearance === loading) {
                return true;
            }
            this.loadingAppearance = loading;
            const backgroundColor = loading ? '#00000000' : this.backgroundColor;
            this.setVibrancy(loading ? 'popover' : null);
            this.setBackgroundColor(backgroundColor);
            this.view.setBackgroundColor(backgroundColor);
            return true;
        }
        /**
     * Keeps the web view at least `overscan` in size, anchored to the frame's
     * top-left corner, until cleared with `null`. A frame growing around an
     * oversized view reveals content the renderer has already painted.
     */ setViewOverscan(overscan) {
            if (overscan === null && this.overscan === null) {
                return;
            }
            this.overscan = overscan;
            this.layoutView();
        }
        layoutView() {
            if (this.isDestroyed()) {
                return;
            }
            const [width = 0, height = 0] = this.getContentSize();
            const overscan = this.overscan;
            this.view.setBounds({
                height: Math.max(height, overscan?.height ?? 0),
                width: Math.max(width, overscan?.width ?? 0),
                x: 0,
                y: 0
            });
        }
    };
/**
 * The Windows and Linux main window: a plain `BrowserWindow`. These platforms
 * never animate the window's size, so nothing needs a view larger than the
 * frame, and a view Electron lays out itself keeps what a child view loses
 * there: the rounded corners Linux client-side decorations clip the web
 * contents to, and a size that follows a fast drag to its last frame.
 */ const defineBrowserShellMainWindowFrame = ()=>class BrowserShellMainWindowFrame extends external_electron_.BrowserWindow {
        constructor({ application: _application, platform: _platform, ...options }){
            super(options);
        }
        /** The view always fills the frame; there is nothing to hold. */ setViewOverscan(_overscan) {}
        /** Windows and Linux retain their opaque loading background. */ setLoadingAppearance(_loading) {
            return false;
        }
    };
let OverscanShellMainWindowFrameClass;
let BrowserShellMainWindowFrameClass;
/**
 * Creates the main application window for `options.platform`. The classes
 * extend Electron's window classes, so they are defined on first use rather
 * than at import time.
 */ const createShellMainWindowFrame = (options)=>{
    if (options.platform === 'darwin') {
        OverscanShellMainWindowFrameClass ??= defineOverscanShellMainWindowFrame();
        return new OverscanShellMainWindowFrameClass(options);
    }
    BrowserShellMainWindowFrameClass ??= defineBrowserShellMainWindowFrame();
    return new BrowserShellMainWindowFrameClass(options);
};

;

export { defineOverscanShellMainWindowFrame, defineBrowserShellMainWindowFrame, OverscanShellMainWindowFrameClass, BrowserShellMainWindowFrameClass, createShellMainWindowFrame };
