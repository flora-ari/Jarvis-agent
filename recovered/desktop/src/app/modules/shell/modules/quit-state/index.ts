import { __decorate } from 'tslib';
import { injectable } from 'inversify';




class ShellQuitState {
    get isQuitting() {
        return this.quitting;
    }
    begin() {
        this.quitting = true;
    }
    cancel() {
        this.quitting = false;
    }
    constructor(){
        this.quitting = false;
    }
}
ShellQuitState = __decorate([
    injectable()
], ShellQuitState);

;

export { ShellQuitState };
