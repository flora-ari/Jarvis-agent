import { __decorate } from 'tslib';
import { injectable } from 'inversify';




class ShellMenuGroup {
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
ShellMenuGroup = __decorate([
    injectable()
], ShellMenuGroup);

;

export { ShellMenuGroup };
