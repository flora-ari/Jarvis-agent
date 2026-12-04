import { ShellMenuItem } from '../../../base/item/index';
import { APPLICATION_MENU_GROUP_ID } from '../../consts';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellAboutMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'about'
        };
    }
    constructor(...args){
        super(...args), this.groupId = APPLICATION_MENU_GROUP_ID, this.id = 'application.about', this.priority = 100, this.sectionPriority = (/* inlined export .APPLICATION_INFORMATION_SECTION_PRIORITY */100);
    }
}
ShellAboutMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellAboutMenuItem);

;

export { ShellAboutMenuItem };
