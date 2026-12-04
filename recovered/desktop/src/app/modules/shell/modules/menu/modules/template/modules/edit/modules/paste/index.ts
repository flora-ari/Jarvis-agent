import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellPasteMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'paste'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .EDIT_MENU_GROUP_ID */"edit"), this.id = 'edit.paste', this.platforms = [
            'darwin'
        ], this.priority = 300, this.sectionPriority = (/* inlined export .EDIT_CLIPBOARD_SECTION_PRIORITY */200);
    }
}
ShellPasteMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellPasteMenuItem);

;

export { ShellPasteMenuItem };
