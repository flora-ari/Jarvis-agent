import { DesktopFeaturesState } from './modules/state/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';






class DesktopFeatures {
    get featureIds() {
        return this.supportedFeatureIds;
    }
    async prepare(supportedFeatureIds) {
        this.supportedFeatureIds = supportedFeatureIds;
    }
    async clear() {
        await this.state.clear();
    }
    constructor(){
        this.supportedFeatureIds = [];
    }
}
__decorate([
    inject(DesktopFeaturesState),
    __metadata("design:type", typeof DesktopFeaturesState === "undefined" ? Object : DesktopFeaturesState)
], DesktopFeatures.prototype, "state", void 0);
DesktopFeatures = __decorate([
    injectable()
], DesktopFeatures);

;

export { DesktopFeatures };
