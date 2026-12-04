import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellForceReloadMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'forceReload'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .VIEW_MENU_GROUP_ID */"view"), this.id = 'view.force-reload', this.platforms = [
            'linux',
            'win32'
        ], this.priority = 200, this.sectionPriority = (/* inlined export .VIEW_RELOAD_SECTION_PRIORITY */100);
    }
}
ShellForceReloadMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellForceReloadMenuItem);

;

export { ShellForceReloadMenuItem };
