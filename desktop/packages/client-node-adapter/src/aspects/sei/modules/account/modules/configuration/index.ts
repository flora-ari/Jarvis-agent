import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { resolveAccountAuthenticatorProfile } from './utils';
import { ACCOUNT_CLIENT_PLATFORMS } from './consts';
import { ACCOUNT_CONFIG } from '../../../../../../consts/identifiers';
import { PreferencesShellService } from '../../../preferences/index';
import { AccountPlatform } from '../platform/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
import * as __wp_643 from 'node:perf_hooks';












class AccountConfig {
    get current() {
        if (!this.value) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The account configuration is not available.');
        }
        return this.value;
    }
    getStartupRuntimeSnapshot(environment, platform) {
        let configuration = this.value;
        if (configuration === undefined) {
            const profile = this.profiles[environment];
            if (!profile || platform === base_ClientRuntimePlatform.Web) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The desktop configuration is unavailable for launch diagnostics.');
            }
            configuration = resolveAccountAuthenticatorProfile(profile, environment, `${platform}-client`);
        }
        const { apiBaseUrl, clientPlatform, environment: resolvedEnvironment, webOrigin } = configuration;
        return Object.freeze({
            apiBaseUrl,
            clientPlatform,
            environment: resolvedEnvironment,
            webOrigin
        });
    }
    async initialize() {
        if (this.value) {
            return;
        }
        if (this.flight) {
            await this.flight;
            return;
        }
        const flight = this.resolve();
        this.flight = flight;
        try {
            await flight;
        } finally{
            if (this.flight === flight) {
                this.flight = undefined;
            }
        }
    }
    async resolve() {
        const [, systemPlatform] = await Promise.all([
            this.preferences.initialize(),
            this.platform.get()
        ]);
        const environment = this.preferences.environment.value;
        const profile = this.profiles[environment];
        if (!profile) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The current environment does not have an account profile.');
        }
        this.value = resolveAccountAuthenticatorProfile(profile, environment, ACCOUNT_CLIENT_PLATFORMS[systemPlatform]);
    }
}
__decorate([
    inject(ACCOUNT_CONFIG),
    __metadata("design:type", typeof AccountAuthenticatorConfig === "undefined" ? Object : AccountAuthenticatorConfig)
], AccountConfig.prototype, "profiles", void 0);
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], AccountConfig.prototype, "preferences", void 0);
__decorate([
    inject(AccountPlatform),
    __metadata("design:type", typeof AccountPlatform === "undefined" ? Object : AccountPlatform)
], AccountConfig.prototype, "platform", void 0);
AccountConfig = __decorate([
    injectable()
], AccountConfig);

// EXTERNAL MODULE: external "node:perf_hooks"
var external_node_perf_hooks_ = __wp_643;
;

export { AccountConfig, external_node_perf_hooks_ };
