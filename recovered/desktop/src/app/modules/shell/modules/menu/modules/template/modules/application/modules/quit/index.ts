import { ShellMenuItem } from '../../../base/item/index';
import { APPLICATION_MENU_GROUP_ID } from '../../consts';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellQuitMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'quit'
        };
    }
    constructor(...args){
        super(...args), this.groupId = APPLICATION_MENU_GROUP_ID, this.id = 'application.quit', this.priority = 100, this.sectionPriority = (/* inlined export .APPLICATION_QUIT_SECTION_PRIORITY */500);
    }
}
ShellQuitMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellQuitMenuItem);

;

export { ShellQuitMenuItem };
