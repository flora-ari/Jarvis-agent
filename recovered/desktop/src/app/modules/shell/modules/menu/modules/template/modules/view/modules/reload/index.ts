import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellReloadMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'reload'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .VIEW_MENU_GROUP_ID */"view"), this.id = 'view.reload', this.platforms = [
            'linux',
            'win32'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .VIEW_RELOAD_SECTION_PRIORITY */100);
    }
}
ShellReloadMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellReloadMenuItem);

;

export { ShellReloadMenuItem };
