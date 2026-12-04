import { SHELL_ZOOM_FACTORS } from './consts';
import { SHELL_ZOOM_EPSILON } from './consts';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellZoom {
    install() {
        if (this.installed) {
            return;
        }
        this.installed = true;
        this.configuration.application.on('browser-window-created', this.handleWindowCreated);
    }
    change(action, contents = external_electron_.webContents.getFocusedWebContents()) {
        if (!contents || contents.isDestroyed()) {
            return;
        }
        if (action === 'reset') {
            contents.setZoomFactor(1);
            return;
        }
        const current = contents.getZoomFactor();
        const minimum = SHELL_ZOOM_FACTORS["0"];
        const maximum = SHELL_ZOOM_FACTORS[SHELL_ZOOM_FACTORS.length - 1];
        const next = action === 'in' ? SHELL_ZOOM_FACTORS.find((factor)=>factor > current + SHELL_ZOOM_EPSILON) ?? maximum : SHELL_ZOOM_FACTORS.findLast((factor)=>factor < current - SHELL_ZOOM_EPSILON) ?? minimum;
        contents.setZoomFactor(Math.min(maximum, Math.max(minimum, next)));
    }
    resolveAction(input) {
        if (input.type !== 'keyDown' || input.isComposing || input.alt) {
            return null;
        }
        const hasPrimaryModifier = this.configuration.platform === 'darwin' ? input.meta && !input.control : input.control && !input.meta;
        if (!hasPrimaryModifier) {
            return null;
        }
        if (input.key === '+' || input.key === '=') {
            return 'in';
        }
        if (input.shift) {
            return null;
        }
        if (input.key === '-') {
            return 'out';
        }
        if (input.key === '0') {
            return 'reset';
        }
        return null;
    }
    constructor(){
        this.installed = false;
        this.handleWindowCreated = (_event, window)=>{
            window.webContents.on('before-input-event', (event, input)=>{
                const action = this.resolveAction(input);
                if (!action) {
                    return;
                }
                // Also suppress menu accelerators so one key press changes zoom only once.
                event.preventDefault();
                this.change(action, window.webContents);
            });
        };
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellZoom.prototype, "configuration", void 0);
ShellZoom = __decorate([
    injectable()
], ShellZoom);

;

export { ShellZoom };
