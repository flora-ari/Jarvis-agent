import { createProtocolFailure } from './utils';
import * as external_node_child_process_namespaceObject from 'node:child_process';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class ProtocolCommand {
    async run(program, arguments_, diagnostic, allowMissing = false) {
        try {
            return await new Promise((resolve, reject)=>{
                (0,external_node_child_process_namespaceObject.execFile)(program, [
                    ...arguments_
                ], {
                    encoding: 'utf8',
                    windowsHide: true,
                    timeout: 10000,
                    maxBuffer: 2 * 1024 * 1024
                }, (error, stdout)=>{
                    if (!error) {
                        resolve(stdout);
                        return;
                    }
                    if (allowMissing && error.code === 1) {
                        resolve(null);
                        return;
                    }
                    reject(error);
                });
            });
        } catch (error) {
            // execFile errors include argv. Keep even malformed system associations private.
            throw createProtocolFailure(error, 'The operating system protocol registration command failed.', diagnostic.phase, diagnostic.operation, 10000);
        }
    }
}
ProtocolCommand = __decorate([
    injectable()
], ProtocolCommand);

;

export { ProtocolCommand };
