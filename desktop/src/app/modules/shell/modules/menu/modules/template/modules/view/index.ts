import { ShellMenuGroup } from '../base/group/index';
import { ShellMenuContext } from '../context/index';
import { SHELL_MENU_GROUP } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';
















class ShellViewMenuGroup extends ShellMenuGroup {
    create(items) {
        if (items.length === 0) {
            return undefined;
        }
        return {
            label: this.context.copy.view,
            submenu: [
                ...items
            ]
        };
    }
    constructor(...args){
        super(...args), this.id = (/* inlined export .VIEW_MENU_GROUP_ID */"view"), this.platforms = [
            'darwin',
            'linux',
            'win32'
        ], this.priority = 400;
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellViewMenuGroup.prototype, "context", void 0);
ShellViewMenuGroup = __decorate([
    provide(SHELL_MENU_GROUP),
    injectable()
], ShellViewMenuGroup);

;

export { ShellViewMenuGroup };
