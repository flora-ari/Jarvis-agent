import { ShellMenuGroup } from '../base/group/index';
import { ShellMenuContext } from '../context/index';
import { SHELL_MENU_GROUP } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';












class ShellFileMenuGroup extends ShellMenuGroup {
    create(items) {
        if (this.context.platform !== 'darwin') {
            return {
                role: 'fileMenu'
            };
        }
        if (items.length === 0) {
            return undefined;
        }
        return {
            label: this.context.copy.file,
            submenu: [
                ...items
            ]
        };
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .FILE_MENU_GROUP_ID */"file"), this.priority = 200;
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellFileMenuGroup.prototype, "context", void 0);
ShellFileMenuGroup = __decorate([
    provide(SHELL_MENU_GROUP),
    injectable()
], ShellFileMenuGroup);

;

export { ShellFileMenuGroup };
