import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { FileCacheService } from '../../../../modules/file-cache/service';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class FileCacheWebService extends readonly_events_ReadonlyEvents {
    async open(params) {
        return await this.owner.open(params);
    }
    async read(params) {
        return await this.owner.read(params);
    }
    async beginWrite(params) {
        return await this.owner.beginWrite(params);
    }
    async writeChunk(params) {
        return await this.owner.writeChunk(params);
    }
    async commitWrite(params) {
        return await this.owner.commitWrite(params);
    }
    async abortWrite(params) {
        await this.owner.abortWrite(params);
    }
}
__decorate([
    inject(FileCacheService),
    __metadata("design:type", typeof FileCacheService === "undefined" ? Object : FileCacheService)
], FileCacheWebService.prototype, "owner", void 0);
FileCacheWebService = __decorate([
    injectable()
], FileCacheWebService);

;

export { FileCacheWebService };
