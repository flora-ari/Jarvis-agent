import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellUndoMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'undo'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .EDIT_MENU_GROUP_ID */"edit"), this.id = 'edit.undo', this.platforms = [
            'darwin'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .EDIT_HISTORY_SECTION_PRIORITY */100);
    }
}
ShellUndoMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellUndoMenuItem);

;

export { ShellUndoMenuItem };
