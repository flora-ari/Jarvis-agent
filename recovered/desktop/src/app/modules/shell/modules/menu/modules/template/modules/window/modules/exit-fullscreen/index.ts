import { ShellMenuItem } from '../../../base/item/index';
import { ShellSurfaces } from '../../../../../../../surfaces/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';










class ShellExitFullscreenMenuItem extends ShellMenuItem {
    create() {
        return {
            accelerator: 'Control+Command+F',
            acceleratorWorksWhenHidden: true,
            click: this.exitFullScreen,
            label: 'Exit Full Screen',
            visible: false
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .WINDOW_MENU_GROUP_ID */"window"), this.id = 'window.exit-fullscreen', this.platforms = [
            'darwin'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .WINDOW_FULLSCREEN_SECTION_PRIORITY */100), this.exitFullScreen = (_item, window)=>{
            this.surfaces.exitMainFullScreen(window);
        };
    }
}
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], ShellExitFullscreenMenuItem.prototype, "surfaces", void 0);
ShellExitFullscreenMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellExitFullscreenMenuItem);

;

export { ShellExitFullscreenMenuItem };
