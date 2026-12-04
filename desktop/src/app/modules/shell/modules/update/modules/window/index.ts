import { DESKTOP_UPDATE_CHANNEL } from '../../../../../../../modules/desktop-update-api/index';
import { DESKTOP_UPDATE_CHANGED_CHANNEL } from '../../../../../../../modules/desktop-update-api/index';
import { POPUP_PADDING } from '../../../../../../../modules/desktop-update-api/index';
import { DesktopAssets } from '../../../../../assets/index';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { ShellDiagnostics } from '../../../diagnostics/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class ShellUpdateWindow {
    install(handlers) {
        this.handlers = handlers;
        this.configuration.ipc.handle(DESKTOP_UPDATE_CHANNEL, async (event, method, params)=>{
            if (!this.isTrustedSender(event)) {
                throw new Error('Desktop update sender is not trusted');
            }
            switch(method){
                case 'get':
                    return this.state;
                case 'action':
                    return await handlers.action();
                case 'manual-download':
                    return await handlers.manualDownload();
                case 'resize':
                    this.resize(params);
                    return;
                default:
                    throw new TypeError('Unknown desktop update operation');
            }
        });
    }
    attach(parent) {
        if (this.parent === parent) {
            return;
        }
        this.detach();
        this.parent = parent;
        for (const name of [
            'move',
            'moved',
            'resize',
            'resized',
            'show',
            'hide',
            'focus',
            'blur',
            'minimize',
            'restore',
            'maximize',
            'unmaximize',
            'enter-full-screen',
            'leave-full-screen'
        ]){
            const listener = ()=>{
                this.synchronize();
                // AppKit can omit show/hide notifications while still emitting focus/blur.
                // Native visibility can also lag those callbacks until the call returns.
                if (name === 'show' || name === 'restore' || name === 'hide' || name === 'minimize' || name === 'focus' || name === 'blur') {
                    setImmediate(()=>{
                        if (this.parent === parent) {
                            this.synchronize();
                        }
                    });
                }
            };
            parent.on(name, listener);
            this.parentListeners.push([
                name,
                listener
            ]);
        }
        const closed = ()=>this.detach();
        parent.on('closed', closed);
        this.parentListeners.push([
            'closed',
            closed
        ]);
        this.synchronize();
    }
    setState(state) {
        this.state = state;
        const contents = this.contents();
        if (contents && !contents.isDestroyed() && this.loaded) {
            contents.send(DESKTOP_UPDATE_CHANGED_CHANNEL, state);
        }
        this.synchronize();
    }
    isVisible() {
        if (this.requiredView) {
            return this.requiredView.getVisible();
        }
        return Boolean(this.window && !this.window.isDestroyed() && this.window.isVisible());
    }
    dispose() {
        this.detach();
        this.configuration.ipc.removeHandler(DESKTOP_UPDATE_CHANNEL);
        this.handlers = undefined;
    }
    detach() {
        for (const [name, listener] of this.parentListeners){
            this.parent?.removeListener(name, listener);
        }
        this.parentListeners.length = 0;
        this.destroyPresentation();
        this.parent = undefined;
    }
    destroyPresentation() {
        const window = this.window;
        const view = this.requiredView;
        this.window = undefined;
        this.requiredView = undefined;
        this.loaded = false;
        this.measured = false;
        if (window && !window.isDestroyed()) {
            window.destroy();
        }
        if (view) {
            if (this.parent && !this.parent.isDestroyed()) {
                this.parent.contentView.removeChildView(view);
            }
            if (!view.webContents.isDestroyed()) {
                view.webContents.close();
            }
        }
        this.handlers?.visibilityChanged(false);
    }
    contents() {
        if (this.requiredView) {
            return this.requiredView.webContents;
        }
        const window = this.window;
        return window && !window.isDestroyed() ? window.webContents : undefined;
    }
    isTrustedSender(event) {
        const contents = this.contents();
        return Boolean(contents && !contents.isDestroyed() && event.sender === contents && event.senderFrame === contents.mainFrame);
    }
    resize(params) {
        if (!params || typeof params !== 'object' || !('width' in params) || !('height' in params)) {
            throw new TypeError('Invalid desktop update size');
        }
        const { width, height } = params;
        if (typeof width !== 'number' || typeof height !== 'number' || !Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 || width > 4096 || height > 4096) {
            throw new TypeError('Invalid desktop update size');
        }
        if (this.state.mode !== 'required') {
            this.size = {
                width: Math.ceil(width),
                height: Math.ceil(height)
            };
            this.measured = true;
        }
        this.synchronize();
    }
    bounds() {
        const parent = this.parent;
        if (!parent || parent.isDestroyed()) {
            return undefined;
        }
        const content = parent.getContentBounds();
        if (this.state.mode === 'required') {
            return content;
        }
        return {
            ...this.size,
            x: content.x + content.width - 20 - this.size.width + POPUP_PADDING.right,
            y: content.y + content.height - 20 - this.size.height + POPUP_PADDING.bottom
        };
    }
    synchronize() {
        const parent = this.parent;
        if (!parent || parent.isDestroyed()) {
            return;
        }
        const visible = this.state.mode !== 'silent' && parent.isVisible() && !parent.isMinimized();
        if (!visible) {
            this.window?.hide();
            this.requiredView?.setVisible(false);
            this.handlers?.visibilityChanged(false);
            return;
        }
        const embedded = this.configuration.platform === 'darwin' && this.state.mode === 'required';
        if (embedded ? this.window : this.requiredView) {
            this.destroyPresentation();
        }
        if (embedded) {
            this.synchronizeRequiredView(parent);
            return;
        }
        const window = this.window ?? this.create(parent);
        const bounds = this.bounds();
        if (bounds && !this.positioning) {
            const current = window.getBounds();
            if (Object.entries(bounds).some(([key, value])=>current[key] !== value)) {
                this.positioning = true;
                try {
                    window.setBounds(bounds, false);
                } finally{
                    this.positioning = false;
                }
            }
        }
        const ready = this.loaded && (this.state.mode === 'required' || this.measured);
        if (ready && !window.isVisible()) {
            window.showInactive();
        } else if (!ready && window.isVisible()) {
            window.hide();
        }
        this.handlers?.visibilityChanged(this.loaded && window.isVisible());
    }
    synchronizeRequiredView(parent) {
        const view = this.requiredView ?? this.createRequiredView(parent);
        const { width, height } = parent.getContentBounds();
        const current = view.getBounds();
        if (current.width !== width || current.height !== height) {
            view.setBounds({
                x: 0,
                y: 0,
                width,
                height
            });
        }
        view.setVisible(this.loaded);
        if (this.loaded && parent.isFocused() && !view.webContents.isFocused()) {
            view.webContents.focus();
        }
        this.handlers?.visibilityChanged(this.loaded);
    }
    webPreferences() {
        return {
            preload: this.assets.desktopUpdatePreloadPath,
            partition: 'desktop-update',
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true,
            backgroundThrottling: false
        };
    }
    createRequiredView(parent) {
        const view = new external_electron_.WebContentsView({
            webPreferences: this.webPreferences()
        });
        this.requiredView = view;
        // The native parent clips the backdrop with its current window shape.
        view.setBackgroundColor('#00000000');
        view.setVisible(false);
        parent.contentView.addChildView(view);
        this.load(view.webContents);
        return view;
    }
    create(parent) {
        const window = new external_electron_.BrowserWindow({
            ...this.bounds(),
            parent,
            frame: false,
            transparent: true,
            backgroundColor: '#00000000',
            hasShadow: false,
            show: false,
            movable: false,
            resizable: false,
            minimizable: false,
            maximizable: false,
            fullscreenable: false,
            closable: false,
            skipTaskbar: true,
            title: 'Today Update',
            webPreferences: this.webPreferences()
        });
        this.window = window;
        window.setMenu(null);
        window.on('will-move', (event)=>event.preventDefault());
        window.on('move', ()=>this.synchronize());
        window.on('close', (event)=>event.preventDefault());
        this.load(window.webContents);
        return window;
    }
    async load(contents) {
        contents.setWindowOpenHandler(()=>({
                action: 'deny'
            }));
        contents.on('will-navigate', (event)=>event.preventDefault());
        contents.on('render-process-gone', ()=>{
            if (contents !== this.contents()) {
                return;
            }
            this.destroyPresentation();
            this.diagnostics.record('desktop_update_renderer_failed');
            if (!this.recoveredRenderer) {
                this.recoveredRenderer = true;
                this.synchronize();
            }
        });
        try {
            await contents.loadFile(this.assets.desktopUpdatePagePath);
            if (this.contents() !== contents || contents.isDestroyed()) {
                return;
            }
            this.loaded = true;
            contents.send(DESKTOP_UPDATE_CHANGED_CHANNEL, this.state);
            this.synchronize();
        } catch  {
            if (contents === this.contents()) {
                this.diagnostics.record('desktop_update_page_load_failed');
            }
        }
    }
    constructor(){
        this.state = {
            state: null,
            mode: 'silent',
            pending: false,
            locale: 'en'
        };
        this.size = {
            width: (/* inlined export .DESKTOP_UPDATE_CARD_WIDTH */320) + POPUP_PADDING.left + POPUP_PADDING.right,
            height: 180
        };
        this.loaded = false;
        this.measured = false;
        this.positioning = false;
        this.recoveredRenderer = false;
        this.parentListeners = [];
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellUpdateWindow.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellUpdateWindow.prototype, "configuration", void 0);
__decorate([
    inject(ShellDiagnostics),
    __metadata("design:type", typeof ShellDiagnostics === "undefined" ? Object : ShellDiagnostics)
], ShellUpdateWindow.prototype, "diagnostics", void 0);
ShellUpdateWindow = __decorate([
    injectable()
], ShellUpdateWindow);

;

export { ShellUpdateWindow };
