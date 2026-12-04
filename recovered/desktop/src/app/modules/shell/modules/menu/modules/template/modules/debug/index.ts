import { ShellMenuGroup } from '../base/group/index';
import { ShellMenuContext } from '../context/index';
import { DISABLED_PROVIDER } from '../../../../../../../../consts';
import { ShellMenuItem } from '../base/item/index';
import { ShellSurfaces } from '../../../../../surfaces/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';











class ShellDebugMenuGroup extends ShellMenuGroup {
    create(items) {
        if (items.length === 0) {
            return undefined;
        }
        return {
            label: this.context.copy.debug,
            submenu: [
                ...items
            ]
        };
    }
    constructor(...args){
        super(...args), this.id = 'debug', this.priority = 600;
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellDebugMenuGroup.prototype, "context", void 0);
ShellDebugMenuGroup = __decorate([
    provide( false ? 0 : DISABLED_PROVIDER),
    injectable()
], ShellDebugMenuGroup);
class ShellTodayDemoMenuItem extends ShellMenuItem {
    create() {
        return {
            label: this.context.copy.todayDemo,
            click: this.open
        };
    }
    constructor(...args){
        super(...args), this.groupId = 'debug', this.id = 'debug.today-demo', this.priority = 100, this.sectionPriority = 100, this.open = ()=>{
            this.surfaces.openTodayDemo();
        };
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellTodayDemoMenuItem.prototype, "context", void 0);
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], ShellTodayDemoMenuItem.prototype, "surfaces", void 0);
ShellTodayDemoMenuItem = __decorate([
    provide( false ? 0 : DISABLED_PROVIDER),
    injectable()
], ShellTodayDemoMenuItem);
class ShellNotificationDemoMenuItem extends ShellMenuItem {
    create() {
        return {
            label: this.context.copy.notificationDemo,
            click: this.open
        };
    }
    constructor(...args){
        super(...args), this.groupId = 'debug', this.id = 'debug.notification-demo', this.priority = 200, this.sectionPriority = 100, this.platforms = [
            'darwin'
        ], this.open = ()=>{
            this.surfaces.openNotificationDemo();
        };
    }
}
__decorate([
    inject(ShellMenuContext),
    __metadata("design:type", typeof ShellMenuContext === "undefined" ? Object : ShellMenuContext)
], ShellNotificationDemoMenuItem.prototype, "context", void 0);
__decorate([
    inject(ShellSurfaces),
    __metadata("design:type", typeof ShellSurfaces === "undefined" ? Object : ShellSurfaces)
], ShellNotificationDemoMenuItem.prototype, "surfaces", void 0);
ShellNotificationDemoMenuItem = __decorate([
    provide( false ? 0 : DISABLED_PROVIDER),
    injectable()
], ShellNotificationDemoMenuItem);

;

export { ShellDebugMenuGroup, ShellTodayDemoMenuItem, ShellNotificationDemoMenuItem };
