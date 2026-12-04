import { ShellMenuItem } from '../../../base/item/index';
import { ShellMenuContext } from '../../../context/index';
import { ShellZoom } from '../../../../../../../zoom/index';
import { SHELL_MENU_ITEM } from '../../../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';











class ShellZoomInMenuItem extends ShellMenuItem {
    create() {
        return {
            accelerator: 'CommandOrControl+=',
            click: this.zoomIn,
            label: this.context.copy.zoomIn
        };
    }
    constructor(...args){
        super(...args), this.groupId = (/* inlined export .VIEW_MENU_GROUP_ID */"view"), this.id = 'view.zoom-in', this.platforms = [
            'darwin',
            'linux',
            'win32'
        ], this.priority = 200, this.sectionPriority = (/* inlined export .VIEW_ZOOM_SECTION_PRIORITY */200), this.zoomIn = ()=>{
            this.zoom.change('in');
        };
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellZoomInMenuItem.prototype, "context", void 0);
__decorate([
    inject(ShellZoom),
    __metadata("design:type", typeof ShellZoom === "undefined" ? Object : ShellZoom)
], ShellZoomInMenuItem.prototype, "zoom", void 0);
ShellZoomInMenuItem = __decorate([
    provide(SHELL_MENU_ITEM),
    injectable()
], ShellZoomInMenuItem);

;

export { ShellZoomInMenuItem };
