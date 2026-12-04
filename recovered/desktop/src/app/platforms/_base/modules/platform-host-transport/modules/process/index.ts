import * as external_node_child_process_namespaceObject from 'node:child_process';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';





class PlatformHostProcess {
    spawn({ binaryPath, environment }) {
        return (0,external_node_child_process_namespaceObject.spawn)(binaryPath, [], {
            env: environment,
            stdio: [
                'pipe',
                'pipe',
                'pipe'
            ]
        });
    }
}
PlatformHostProcess = __decorate([
    injectable()
], PlatformHostProcess);

;

export { PlatformHostProcess };
