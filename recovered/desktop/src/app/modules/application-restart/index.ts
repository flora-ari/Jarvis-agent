import { withDesktopPasswordStore } from './utils';
import { filterDesktopRestartArguments } from './utils';
import { setNodeNetworkInspection } from '../../../utils/node-inspection';
import { scheduleLinuxAppImageRestart } from './linux-app-image';
import { publicRelaunchOptions } from '../../../utils/public-executable';
import { promises_ } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { resolveDesktopDevelopmentRestartRequestPath } from '../../../utils/node-inspection';
import { serializeDesktopDevelopmentRestartRequest } from '../../../utils/node-inspection';
import { DesktopConfiguration } from '../configuration/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import * as __wp_6592 from 'node:inspector';
import * as __wp_4573 from 'node:buffer';











class DesktopApplicationRestart {
    async restart(options = {}) {
        await this.prepare(options);
        setImmediate(()=>{
            this.configuration.application.quit();
        });
    }
    async prepare(options) {
        const { developmentSupervisorDirectory } = this.configuration.current.launchOptions;
        const { nodeNetworkInspectionEnabled } = options;
        if (!developmentSupervisorDirectory) {
            const currentArguments = withDesktopPasswordStore(filterDesktopRestartArguments([
                ...process.execArgv,
                ...process.argv.slice(1)
            ]), this.configuration.linuxPasswordStore);
            const args = typeof nodeNetworkInspectionEnabled === 'boolean' ? setNodeNetworkInspection(currentArguments, nodeNetworkInspectionEnabled) : currentArguments;
            const appImage = this.configuration.platform === 'linux' && this.configuration.environment['APPIMAGE'];
            if (appImage) {
                const terminatorIndex = args.indexOf('--');
                const runtimeArguments = terminatorIndex < 0 ? args : args.slice(0, terminatorIndex);
                if (this.configuration.current.noSandboxOnStartup && !runtimeArguments.includes('--no-sandbox')) {
                    args.unshift('--no-sandbox');
                }
                await scheduleLinuxAppImageRestart({
                    destination: appImage,
                    environment: this.configuration.environment,
                    args
                });
                return;
            }
            this.configuration.application.relaunch({
                args,
                ...publicRelaunchOptions()
            });
            return;
        }
        await (0,promises_.writeFile)(resolveDesktopDevelopmentRestartRequestPath(developmentSupervisorDirectory), serializeDesktopDevelopmentRestartRequest(options), {
            encoding: 'utf8',
            flag: 'wx',
            mode: 384
        });
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopApplicationRestart.prototype, "configuration", void 0);
DesktopApplicationRestart = __decorate([
    injectable()
], DesktopApplicationRestart);

// EXTERNAL MODULE: external "node:inspector"
var external_node_inspector_ = __wp_6592;
// EXTERNAL MODULE: external "node:buffer"
var external_node_buffer_ = __wp_4573;
;

export { DesktopApplicationRestart, external_node_inspector_, external_node_buffer_ };
