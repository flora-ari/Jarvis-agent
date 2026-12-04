import { __decorate } from 'tslib';
import { injectable } from 'inversify';




class ShellMenuItem {
    supports(platform) {
        if (!this.platforms) {
            return true;
        }
        return this.platforms.includes(platform);
    }
    constructor(){
        this.platforms = undefined;
    }
}
ShellMenuItem = __decorate([
    injectable()
], ShellMenuItem);

;

export { ShellMenuItem };
