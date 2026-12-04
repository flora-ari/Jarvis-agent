import { DebugDemoWebService } from './modules/demo/index';
import { DebugTodayDemoWebService } from './modules/today-demo/index';
import { DebugNotificationDemoWebService } from './modules/notification-demo/index';
import { DebugSocketWebService } from './modules/socket/index';
import { DebugConsoleWebService } from './modules/console/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class DebugWebService {
}
__decorate([
    inject(DebugDemoWebService),
    __metadata("design:type", typeof IWebExtendedDebugDemoModule === "undefined" ? Object : IWebExtendedDebugDemoModule)
], DebugWebService.prototype, "demo", void 0);
__decorate([
    inject(DebugTodayDemoWebService),
    __metadata("design:type", typeof IWebExtendedDebugTodayDemoModule === "undefined" ? Object : IWebExtendedDebugTodayDemoModule)
], DebugWebService.prototype, "todayDemo", void 0);
__decorate([
    inject(DebugNotificationDemoWebService),
    __metadata("design:type", typeof IWebExtendedDebugNotificationDemoModule === "undefined" ? Object : IWebExtendedDebugNotificationDemoModule)
], DebugWebService.prototype, "notificationDemo", void 0);
__decorate([
    inject(DebugSocketWebService),
    __metadata("design:type", typeof IWebExtendedDebugSocketModule === "undefined" ? Object : IWebExtendedDebugSocketModule)
], DebugWebService.prototype, "socket", void 0);
__decorate([
    inject(DebugConsoleWebService),
    __metadata("design:type", typeof IWebExtendedDebugConsoleModule === "undefined" ? Object : IWebExtendedDebugConsoleModule)
], DebugWebService.prototype, "console", void 0);
DebugWebService = __decorate([
    injectable()
], DebugWebService);

;

export { DebugWebService };
