import { ShellMenuItem } from '../../../base/item/index';
import { APPLICATION_MENU_GROUP_ID } from '../../consts';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellServicesMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'services'
        };
    }
    constructor(...args){
        super(...args), this.groupId = APPLICATION_MENU_GROUP_ID, this.id = 'application.services', this.platforms = [
            'darwin'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .APPLICATION_SERVICES_SECTION_PRIORITY */300);
    }
}
ShellServicesMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellServicesMenuItem);

;

export { ShellServicesMenuItem };
