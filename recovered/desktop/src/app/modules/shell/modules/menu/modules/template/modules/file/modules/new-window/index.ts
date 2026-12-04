import { ShellMenuItem } from '../../../base/item/index';
import { ShellMenuContext } from '../../../context/index';
import { ShellSurfaces } from '../../../../../../../surfaces/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';











class ShellNewWindowMenuItem extends ShellMenuItem {
    create() {
        return {
            accelerator: 'CommandOrControl+N',
            click: this.openWindow,
            label: this.context.copy.newWindow
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .FILE_MENU_GROUP_ID */"file"), this.id = 'file.new-window', this.platforms = [
            'darwin'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .FILE_OPEN_SECTION_PRIORITY */100), this.openWindow = ()=>{
            this.surfaces.openMain('menu-new-window');
        };
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellNewWindowMenuItem.prototype, "context", void 0);
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], ShellNewWindowMenuItem.prototype, "surfaces", void 0);
ShellNewWindowMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellNewWindowMenuItem);

;

export { ShellNewWindowMenuItem };
