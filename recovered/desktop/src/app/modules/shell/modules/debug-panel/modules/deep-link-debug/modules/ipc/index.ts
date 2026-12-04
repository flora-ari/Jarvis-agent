import { DEEP_LINK_DEBUG_GET_SCHEME_CHANNEL } from '../../../../../../../../../modules/deep-link-debug-api';
import { DEEP_LINK_DEBUG_OPEN_CHANNEL } from '../../../../../../../../../modules/deep-link-debug-api';
import { resolveDeepLinkDebugUrl } from './utils';
import { resolveDesktopDeepLinkScheme } from '../../../../../../../../../consts/deep-link';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import { ShellDeepLinkDebugWindow } from '../window/index';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ShellDeepLinkDebugIpc {
    install() {
        const ipc = this.configuration.ipc;
        ipc.removeHandler(DEEP_LINK_DEBUG_GET_SCHEME_CHANNEL);
        ipc.removeHandler(DEEP_LINK_DEBUG_OPEN_CHANNEL);
        ipc.handle(DEEP_LINK_DEBUG_GET_SCHEME_CHANNEL, (event)=>{
            this.assertTrustedSender(event);
            return this.scheme;
        });
        ipc.handle(DEEP_LINK_DEBUG_OPEN_CHANNEL, async (event, value)=>{
            this.assertTrustedSender(event);
            const url = resolveDeepLinkDebugUrl(value, this.scheme);
            await external_electron_.shell.openExternal(url);
        });
    }
    get scheme() {
        const { buildEnvironment, releaseRegion } = this.configuration.current;
        return resolveDesktopDeepLinkScheme(buildEnvironment, releaseRegion);
    }
    assertTrustedSender(event) {
        if (this.window.isTrustedSender(event)) {
            return;
        }
        throw new Error('Rejected untrusted Deep Link debug IPC sender');
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ShellDeepLinkDebugIpc.prototype, "configuration", void 0);
__decorate([
    inject(ShellDeepLinkDebugWindow),
    __metadata("design:type", typeof ShellDeepLinkDebugWindow === "undefined" ? Object : ShellDeepLinkDebugWindow)
], ShellDeepLinkDebugIpc.prototype, "window", void 0);
ShellDeepLinkDebugIpc = __decorate([
    injectable()
], ShellDeepLinkDebugIpc);

;

export { ShellDeepLinkDebugIpc };
