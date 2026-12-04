import { DesktopAssets } from '../../../../../assets/index';
import { ShellIconResource } from '../../../icon-resource/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class ShellSurfaceWindowIcon {
    load() {
        if (this.image) {
            return this.image;
        }
        const image = this.resource.load(this.assets.iconPath, 'window_icon');
        this.image = image;
        return image;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellSurfaceWindowIcon.prototype, "assets", void 0);
__decorate([
    inject(ShellIconResource),
    __metadata("design:type", typeof ShellIconResource === "undefined" ? Object : ShellIconResource)
], ShellSurfaceWindowIcon.prototype, "resource", void 0);
ShellSurfaceWindowIcon = __decorate([
    injectable()
], ShellSurfaceWindowIcon);

;

export { ShellSurfaceWindowIcon };
