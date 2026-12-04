import { ShellMenuItem } from '../../../base/item/index';
import { APPLICATION_MENU_GROUP_ID } from '../../consts';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellHideOthersMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'hideOthers'
        };
    }
    constructor(...args){
        super(...args), this.groupId = APPLICATION_MENU_GROUP_ID, this.id = 'application.hide-others', this.platforms = [
            'darwin'
        ], this.priority = 200, this.sectionPriority = (/* inlined export .APPLICATION_VISIBILITY_SECTION_PRIORITY */400);
    }
}
ShellHideOthersMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellHideOthersMenuItem);

;

export { ShellHideOthersMenuItem };
