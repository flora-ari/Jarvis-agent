import { ShellMenuGroup } from '../base/group/index';
import { APPLICATION_MENU_GROUP_ID } from './consts';
import { ShellMenuContext } from '../context/index';
import { SHELL_MENU_GROUP } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';


















class ShellApplicationMenuGroup extends ShellMenuGroup {
    create(items) {
        if (items.length === 0) {
            return undefined;
        }
        return {
            label: this.context.applicationName,
            submenu: [
                ...items
            ]
        };
    }
    constructor(...args){
        super(...args), this.id = APPLICATION_MENU_GROUP_ID, this.priority = 100;
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellApplicationMenuGroup.prototype, "context", void 0);
ShellApplicationMenuGroup = __decorate([
    provide(SHELL_MENU_GROUP),
    injectable()
], ShellApplicationMenuGroup);

;

export { ShellApplicationMenuGroup };
