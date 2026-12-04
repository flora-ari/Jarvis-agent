import { ShellIconBufferRecovery } from './modules/buffer/index';
import { ShellIconDiagnostics } from './modules/diagnostics/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';








class ShellIconResource {
    attachLogs(...args) {
        this.diagnostics.attachLogs(...args);
    }
    load(iconPath, resourceRole) {
        const image = external_electron_.nativeImage.createFromPath(iconPath);
        if (!image.isEmpty()) {
            return image;
        }
        const recovered = this.buffer.recover(iconPath, resourceRole);
        this.diagnostics.record(recovered.diagnostic);
        return recovered.image;
    }
}
__decorate([
    inject(ShellIconBufferRecovery),
    __metadata("design:type", typeof ShellIconBufferRecovery === "undefined" ? Object : ShellIconBufferRecovery)
], ShellIconResource.prototype, "buffer", void 0);
__decorate([
    inject(ShellIconDiagnostics),
    __metadata("design:type", typeof ShellIconDiagnostics === "undefined" ? Object : ShellIconDiagnostics)
], ShellIconResource.prototype, "diagnostics", void 0);
ShellIconResource = __decorate([
    injectable()
], ShellIconResource);

;

export { ShellIconResource };
