import { ShellMenuItem } from '../../../base/item/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate } from 'tslib';
import { provide } from '@inversifyjs/binding-decorators';
import { injectable } from 'inversify';








class ShellToggleFullscreenMenuItem extends ShellMenuItem {
    create() {
        return {
            role: 'togglefullscreen'
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .VIEW_MENU_GROUP_ID */"view"), this.id = 'view.toggle-fullscreen', this.platforms = [
            'linux',
            'win32'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .VIEW_FULLSCREEN_SECTION_PRIORITY */300);
    }
}
ShellToggleFullscreenMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellToggleFullscreenMenuItem);

;

export { ShellToggleFullscreenMenuItem };
