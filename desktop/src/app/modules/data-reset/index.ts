import { ClientNodeAdapter } from '../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopDataResetRequest } from './modules/request/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class DesktopDataReset {
    constructor(){
        this.requestReset = async ()=>{
            return await this.request.requestReset(async ()=>{
                await this.nodeAdapter.dispose({
                    forDataReset: true
                });
            });
        };
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopDataReset.prototype, "nodeAdapter", void 0);
__decorate([
    inject(DesktopDataResetRequest),
    __metadata("design:type", typeof DesktopDataResetRequest === "undefined" ? Object : DesktopDataResetRequest)
], DesktopDataReset.prototype, "request", void 0);
DesktopDataReset = __decorate([
    injectable()
], DesktopDataReset);

;

export { DesktopDataReset };
