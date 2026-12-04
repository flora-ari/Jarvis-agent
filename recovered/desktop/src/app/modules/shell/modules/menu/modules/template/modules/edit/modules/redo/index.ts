import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellRedoMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'redo'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .EDIT_MENU_GROUP_ID */"edit"), this.id = 'edit.redo', this.platforms = [
            'darwin'
        ], this.priority = 200, this.sectionPriority = (/* inlined export .EDIT_HISTORY_SECTION_PRIORITY */100);
    }
}
ShellRedoMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellRedoMenuItem);

;

export { ShellRedoMenuItem };
