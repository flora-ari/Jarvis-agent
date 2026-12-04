import { createOpacityVariant } from './utils';
import { DesktopAssets } from '../../../../../../../assets/index';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import { ShellIconResource } from '../../../../../icon-resource/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class ShellTrayIcon {
    load() {
        const image = this.resource.load(this.assets.trayIconPath, 'tray_icon');
        if (!image) {
            this.destroy();
            return undefined;
        }
        if (this.configuration.platform !== 'darwin') {
            return image;
        }
        image.setTemplateImage(true);
        this.activeImage = image;
        this.dimmedImage = createOpacityVariant(image, (/* inlined export .DIMMED_TRAY_ICON_OPACITY */0.4));
        this.renderedAsOnline = undefined;
        return this.dimmedImage;
    }
    render(tray, online) {
        if (online === this.renderedAsOnline) {
            return;
        }
        let image = this.dimmedImage;
        if (online) {
            image = this.activeImage;
        }
        if (image) {
            tray.setImage(image);
        }
        this.renderedAsOnline = online;
    }
    destroy() {
        this.activeImage = undefined;
        this.dimmedImage = undefined;
        this.renderedAsOnline = undefined;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], ShellTrayIcon.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellTrayIcon.prototype, "configuration", void 0);
__decorate([
    inject(ShellIconResource),
    __metadata("design:type", typeof ShellIconResource === "undefined" ? Object : ShellIconResource)
], ShellTrayIcon.prototype, "resource", void 0);
ShellTrayIcon = __decorate([
    injectable()
], ShellTrayIcon);

;

export { ShellTrayIcon };
