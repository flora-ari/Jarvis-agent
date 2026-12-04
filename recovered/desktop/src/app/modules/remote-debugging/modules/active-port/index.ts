import { DEVTOOLS_ACTIVE_PORT_FILENAME } from './consts';
import { ContextedError } from '../../../../../../packages/utils/src/error';
import { parseDevToolsActivePort } from './utils';
import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { isErrnoException } from './utils';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class DevToolsActivePort {
    prepare() {
        if (this.filePath) {
            return;
        }
        try {
            const application = this.configuration.application;
            const filePath = (0,external_node_path_.join)(application.getPath('sessionData'), DEVTOOLS_ACTIVE_PORT_FILENAME);
            (0,external_node_fs_namespaceObject.rmSync)(filePath, {
                force: true
            });
            application.commandLine.appendSwitch('remote-debugging-port', '0');
            this.filePath = filePath;
        } catch (error) {
            throw new ContextedError('The DevTools active port could not be prepared.', {
                startupPhase: 'remote_debugging_active_port'
            }, {
                cause: error
            });
        }
    }
    async waitForPort({ pollIntervalMilliseconds = (/* inlined export .DEVTOOLS_ACTIVE_PORT_POLL_INTERVAL_MILLISECONDS */25), timeoutMilliseconds = (/* inlined export .DEVTOOLS_ACTIVE_PORT_TIMEOUT_MILLISECONDS */15000) } = {}) {
        const filePath = this.filePath;
        if (!filePath) {
            throw new ContextedError('The DevTools active port was not prepared before Electron became ready.', {
                startupPhase: 'remote_debugging_active_port'
            });
        }
        const timeoutAt = Date.now() + timeoutMilliseconds;
        let result = 'missing';
        while(Date.now() <= timeoutAt){
            const contents = await this.read(filePath);
            const port = contents ? parseDevToolsActivePort(contents) : undefined;
            if (port) {
                return port;
            }
            result = contents === undefined ? 'missing' : 'invalid';
            await new Promise((resolve)=>{
                setTimeout(resolve, pollIntervalMilliseconds);
            });
        }
        throw new ContextedError(`Electron did not publish a valid ${DEVTOOLS_ACTIVE_PORT_FILENAME} file`, {
            startupPhase: 'remote_debugging_active_port',
            startupResult: result,
            ...timeoutMilliseconds === (/* inlined export .DEVTOOLS_ACTIVE_PORT_TIMEOUT_MILLISECONDS */15000) ? {
                startupTimeoutMs: (/* inlined export .DEVTOOLS_ACTIVE_PORT_TIMEOUT_MILLISECONDS */15000)
            } : {}
        });
    }
    async read(filePath) {
        try {
            return await (0,promises_.readFile)(filePath, 'utf8');
        } catch (error) {
            if (isErrnoException(error) && error.code === 'ENOENT') {
                return undefined;
            }
            throw new ContextedError('The DevTools active port could not be read.', {
                startupPhase: 'remote_debugging_active_port'
            }, {
                cause: error
            });
        }
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DevToolsActivePort.prototype, "configuration", void 0);
DevToolsActivePort = __decorate([
    injectable()
], DevToolsActivePort);

;

export { DevToolsActivePort };
