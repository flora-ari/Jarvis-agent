import { __decorate } from 'tslib';
import { injectable } from 'inversify';




class AccountSettings {
    constructor(){
        this.now = Date.now;
        this.refreshSkewMs = 30000;
        this.nativeTimeoutMs = 5000;
        this.retryMinMs = 1000;
        this.retryMaxMs = 30000;
    }
}
AccountSettings = __decorate([
    injectable()
], AccountSettings);

;

export { AccountSettings };
