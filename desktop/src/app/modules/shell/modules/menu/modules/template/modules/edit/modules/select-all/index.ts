import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellSelectAllMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'selectAll'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .EDIT_MENU_GROUP_ID */"edit"), this.id = 'edit.select-all', this.platforms = [
            'darwin'
        ], this.priority = 400, this.sectionPriority = (/* inlined export .EDIT_CLIPBOARD_SECTION_PRIORITY */200);
    }
}
ShellSelectAllMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellSelectAllMenuItem);

;

export { ShellSelectAllMenuItem };
