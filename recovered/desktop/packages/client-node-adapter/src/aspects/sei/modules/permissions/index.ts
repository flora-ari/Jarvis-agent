import { toCanonicalLanguageTag } from '../../../../../../language/src/index';
import { CROSS_PLATFORM_INTERFACE } from '../../../../consts/identifiers';
import { AccountShellService } from '../account/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class PermissionsShellService {
    subscribe(eventName, listener) {
        return this.cpi.permissions.subscribe(eventName, listener);
    }
    listPermissions() {
        return this.cpi.permissions.listPermissions();
    }
    getPermissionInfo(params) {
        const { permissionId } = params;
        return this.cpi.permissions.getPermissionInfo({
            permissionId
        });
    }
    async performPermissionAction(params) {
        // SEI 层的 anchor 已是屏幕坐标（WEI 进来的在 WEI 模块换算过；Shell 自己调用时
        // 本就持有屏幕坐标），原样跨 CPI。
        const { action, permissionId, sourceFrame } = params;
        // Native 自绘的引导浮层要跟产品 UI 语言一致，而宿主读不到 i18next cookie；
        // 语言只经 Account service root 取得（含仅中文构建的固定规则），不另存副本。
        const language = toCanonicalLanguageTag(await this.account.getRequestLanguage());
        await this.cpi.permissions.performPermissionAction({
            action,
            language,
            permissionId,
            ...sourceFrame ? {
                sourceFrame
            } : {}
        });
    }
}
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof ICrossPlatformInterface === "undefined" ? Object : ICrossPlatformInterface)
], PermissionsShellService.prototype, "cpi", void 0);
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], PermissionsShellService.prototype, "account", void 0);
PermissionsShellService = __decorate([
    injectable()
], PermissionsShellService);

;

export { PermissionsShellService };
