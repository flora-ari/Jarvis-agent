import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellCloseMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'close'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .FILE_MENU_GROUP_ID */"file"), this.id = 'file.close', this.platforms = [
            'darwin'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .FILE_CLOSE_SECTION_PRIORITY */200);
    }
}
ShellCloseMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellCloseMenuItem);

;

export { ShellCloseMenuItem };
