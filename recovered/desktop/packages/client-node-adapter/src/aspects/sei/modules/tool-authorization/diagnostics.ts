import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import * as external_node_crypto_ from 'node:crypto';




/** Ephemeral correlation only: never include an account, path, selection or error message. */ class AuthorizationDiscoveryTrace {
    constructor(logger){
        this.logger = logger;
        this.id = (0,external_node_crypto_.randomUUID)();
    }
    async queued(operation, tasks, task) {
        const startedAt = performance.now();
        this.logger.info('tools.authorization', `discovery_id=${this.id} operation=${operation} stage=queue status=started`);
        return await tasks.run(async ()=>{
            this.logger.info('tools.authorization', `discovery_id=${this.id} operation=${operation} stage=queue status=success duration_ms=${Math.round(performance.now() - startedAt)}`);
            return await this.run('operation', task);
        });
    }
    async run(stage, task) {
        const startedAt = performance.now();
        this.logger.info('tools.authorization', `discovery_id=${this.id} stage=${stage} status=started`);
        try {
            const result = await task();
            this.logger.info('tools.authorization', `discovery_id=${this.id} stage=${stage} status=success duration_ms=${Math.round(performance.now() - startedAt)}`);
            return result;
        } catch (error) {
            this.logger.warn('tools.authorization', `discovery_id=${this.id} stage=${stage} status=failure duration_ms=${Math.round(performance.now() - startedAt)} error_code=${interface_error_InterfaceError(error).code}`);
            throw error;
        }
    }
}

;

export { AuthorizationDiscoveryTrace };
