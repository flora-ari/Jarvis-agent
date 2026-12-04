import { ShellMenuItem } from '../../../base/item/index';
import { ShellMenuContext } from '../../../context/index';
import { ShellZoom } from '../../../../../../../zoom/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';











class ShellResetZoomMenuItem extends ShellMenuItem {
    create() {
        return {
            accelerator: 'CommandOrControl+0',
            click: this.resetZoom,
            label: this.context.copy.resetZoom
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .VIEW_MENU_GROUP_ID */"view"), this.id = 'view.reset-zoom', this.platforms = [
            'darwin',
            'linux',
            'win32'
        ], this.priority = 100, this.sectionPriority = (/* inlined export .VIEW_ZOOM_SECTION_PRIORITY */200), this.resetZoom = ()=>{
            this.zoom.change('reset');
        };
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellResetZoomMenuItem.prototype, "context", void 0);
__decorate([
    inject(ShellZoom),
    __metadata("design:type", typeof ShellZoom === "undefined" ? Object : ShellZoom)
], ShellResetZoomMenuItem.prototype, "zoom", void 0);
ShellResetZoomMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellResetZoomMenuItem);

;

export { ShellResetZoomMenuItem };
