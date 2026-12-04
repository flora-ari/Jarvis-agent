import { ShellMenuItem } from '../../../base/item/index';
import { APPLICATION_MENU_GROUP_ID } from '../../consts';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellUnhideMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'unhide'
        };
    }
    constructor(...args){
        super(...args), this.groupId = APPLICATION_MENU_GROUP_ID, this.id = 'application.unhide', this.platforms = [
            'darwin'
        ], this.priority = 300, this.sectionPriority = (/* inlined export .APPLICATION_VISIBILITY_SECTION_PRIORITY */400);
    }
}
ShellUnhideMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellUnhideMenuItem);

;

export { ShellUnhideMenuItem };
