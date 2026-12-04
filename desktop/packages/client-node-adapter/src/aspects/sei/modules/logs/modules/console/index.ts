import { LogsPushTarget } from '../base/logs-push-target/index';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { AdapterLogger } from '../../../../../../base/logger/index';
import { LOGS_PUSH_TARGET } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';










class ConsoleLogsPushTarget extends LogsPushTarget {
    async push(entry) {
        const message = JSON.stringify(entry);
        switch(entry.level){
            case base_LogLevel.Error:
                this.logger.error('logs', message);
                break;
            case base_LogLevel.Warning:
                this.logger.warn('logs', message);
                break;
            case base_LogLevel.Info:
                this.logger.info('logs', message);
                break;
            case base_LogLevel.Log:
                this.logger.debug('logs', message);
                break;
        }
    }
    constructor(...args){
        super(...args), this.target = (/* inlined export .PushTarget.Console */"console");
    }
}
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], ConsoleLogsPushTarget.prototype, "logger", void 0);
ConsoleLogsPushTarget = __decorate([
    provide(LOGS_PUSH_TARGET),
    injectable()
], ConsoleLogsPushTarget);

;

export { ConsoleLogsPushTarget };
