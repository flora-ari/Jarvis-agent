import { ShellMenuGroup } from '../base/group/index';
import { ShellMenuContext } from '../context/index';
import { SHELL_MENU_GROUP } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';
















class ShellEditMenuGroup extends ShellMenuGroup {
    create(items) {
        if (this.context.platform !== 'darwin') {
            return {
                role: 'editMenu'
            };
        }
        if (items.length === 0) {
            return undefined;
        }
        return {
            label: this.context.copy.edit,
            submenu: [
                ...items
            ]
        };
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .EDIT_MENU_GROUP_ID */"edit"), this.priority = 300;
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellEditMenuGroup.prototype, "context", void 0);
ShellEditMenuGroup = __decorate([
    provide(SHELL_MENU_GROUP),
    injectable()
], ShellEditMenuGroup);

;

export { ShellEditMenuGroup };
