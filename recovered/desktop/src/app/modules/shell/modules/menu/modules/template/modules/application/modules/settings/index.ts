import { ShellMenuItem } from '../../../base/item/index';
import { APPLICATION_MENU_GROUP_ID } from '../../consts';
import { ShellMenuContext } from '../../../context/index';
import { ShellSurfaces } from '../../../../../../../surfaces/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';












class ShellSettingsMenuItem extends ShellMenuItem {
    create() {
        return {
            click: this.openSettings,
            icon: external_electron_.nativeImage.createMenuSymbol('gearshape'),
            label: this.context.copy.settings
        };
    }
    constructor(...args){
        super(...args), this.groupId = APPLICATION_MENU_GROUP_ID, this.id = 'application.settings', this.platforms = [
            'darwin'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .APPLICATION_SETTINGS_SECTION_PRIORITY */200), this.openSettings = ()=>{
            this.surfaces.openSettings();
        };
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellSettingsMenuItem.prototype, "context", void 0);
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], ShellSettingsMenuItem.prototype, "surfaces", void 0);
ShellSettingsMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellSettingsMenuItem);

;

export { ShellSettingsMenuItem };
