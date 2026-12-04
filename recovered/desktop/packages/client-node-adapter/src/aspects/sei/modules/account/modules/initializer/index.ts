import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { AccountConfig } from '../configuration/index';
import { AccountLocalSession } from '../local-session/index';
import { AccountSessionTransition } from '../session-transition/index';
import { AdapterLogger } from '../../../../../../base/logger/index';
import { AccountTracer } from '../tracer/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class AccountInitializer {
    async run() {
        if (this.ready) {
            return;
        }
        if (this.flight) {
            await this.flight;
            return;
        }
        const flight = this.restoreSafely();
        this.flight = flight;
        try {
            await flight;
        } finally{
            if (this.flight === flight) {
                this.flight = undefined;
            }
        }
    }
    async restoreSafely() {
        try {
            await this.restore();
        } catch (error) {
            throw interface_error_InterfaceError(error, 'The local account session could not be restored.');
        }
    }
    async restore() {
        try {
            await this.config.initialize();
        } catch (error) {
            this.tracer.pushSessionRestoreFailed({
                restore_stage: 'configuration',
                code: interface_error_InterfaceError(error).code
            });
            throw error;
        }
        const record = await this.local.initialize();
        this.logger.info('account.initializer', `local session restored: record=${record ? 'present' : 'none'} environment=${this.config.current.environment}`);
        try {
            this.transition.restore(record);
        } catch (error) {
            this.tracer.pushSessionRestoreFailed({
                restore_stage: 'state_projection',
                code: interface_error_InterfaceError(error).code
            });
            throw error;
        }
        this.ready = true;
    }
    constructor(){
        this.ready = false;
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountInitializer.prototype, "config", void 0);
__decorate([
    inject(AccountLocalSession),
    __metadata("design:type", typeof AccountLocalSession === "undefined" ? Object : AccountLocalSession)
], AccountInitializer.prototype, "local", void 0);
__decorate([
    inject(AccountSessionTransition),
    __metadata("design:type", typeof AccountSessionTransition === "undefined" ? Object : AccountSessionTransition)
], AccountInitializer.prototype, "transition", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], AccountInitializer.prototype, "logger", void 0);
__decorate([
    inject(AccountTracer),
    __metadata("design:type", typeof AccountTracer === "undefined" ? Object : AccountTracer)
], AccountInitializer.prototype, "tracer", void 0);
AccountInitializer = __decorate([
    injectable()
], AccountInitializer);

;

export { AccountInitializer };
