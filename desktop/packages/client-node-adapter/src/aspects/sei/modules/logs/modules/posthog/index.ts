import { LogsPushTarget } from '../base/logs-push-target/index';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { toPostHogProperties } from './utils';
import { toPostHogEventMetadata } from './utils';
import { createNodePostHogFetch } from '../telemetry-delivery/index';
import { NODE_TELEMETRY_SDK_TIMEOUT_MS } from '../telemetry-delivery/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { NODE_TELEMETRY_DIAGNOSTICS } from '../telemetry-delivery/consts';
import { diagnostics_NodeTelemetryDeliveryDiagnostics as NodeTelemetryDeliveryDiagnostics } from '../telemetry-delivery/diagnostics';
import { LOGS_PUSH_TARGET } from '../../consts';
import { PostHog } from 'posthog-node';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';
import { provide } from '@inversifyjs/binding-decorators';















class PostHogLogsPushTarget extends LogsPushTarget {
    async push(entry) {
        const distinctId = entry.device_id ?? entry.user_id;
        if (!distinctId) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'A stable identity is required to push logs to PostHog.');
        }
        const client = this.resolveClient(entry, this.config.postHog, 'primary');
        const shadowClient = this.resolveClient(entry, this.config.postHogShadow, 'shadow', false);
        const capture = {
            distinctId,
            event: entry.id,
            properties: toPostHogProperties(entry),
            ...toPostHogEventMetadata(entry)
        };
        const primaryResult = client.captureImmediate(capture);
        const results = await Promise.allSettled([
            primaryResult,
            ...shadowClient ? [
                shadowClient.captureImmediate(capture)
            ] : []
        ]);
        if (results[0]?.status === 'rejected') {
            throw results[0].reason;
        }
    }
    dispose() {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        for (const client of this.clients.values()){
            this.shutdownClient(client);
        }
        this.clients.clear();
    }
    async shutdownClient(client) {
        try {
            // posthog-node currently declares this as void but returns a Promise at runtime.
            await client.shutdown(1000);
        } catch  {
        // Logs targets must never recursively report their own shutdown failure.
        }
    }
    resolveClient(entry, profiles, destination, required = true) {
        const profile = profiles?.[entry.runtime_environment];
        if (!profile || profile.projectToken.trim().length === 0 || profile.host.trim().length === 0) {
            if (!required) {
                return null;
            }
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'PostHog log ingestion is not configured for the current environment.');
        }
        const key = `${destination}:${entry.runtime_environment}:${profile.projectToken}:${profile.host}`;
        const existing = this.clients.get(key);
        if (existing) {
            return existing;
        }
        const environment = entry.runtime_environment;
        const client = new PostHog(profile.projectToken, {
            host: profile.host,
            fetch: createNodePostHogFetch((failure)=>{
                this.diagnostics?.record(destination === 'primary' ? 'posthog_primary' : 'posthog_shadow', environment, failure);
            }, this.lifetime.signal),
            fetchRetryCount: 0,
            requestTimeout: NODE_TELEMETRY_SDK_TIMEOUT_MS,
            // Desktop requests originate from the user's device, so allow IP-based location enrichment.
            disableGeoip: false,
            enableExceptionAutocapture: false,
            enableLocalEvaluation: false
        });
        this.clients.set(key, client);
        return client;
    }
    constructor(...args){
        super(...args), this.target = (/* inlined export .PushTarget.PostHog */"posthog"), this.lifetime = new AbortController(), this.clients = new Map();
    }
}
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], PostHogLogsPushTarget.prototype, "config", void 0);
__decorate([
    inject(NODE_TELEMETRY_DIAGNOSTICS),
    optional_optional(),
    __metadata("design:type", typeof NodeTelemetryDeliveryDiagnostics === "undefined" ? Object : NodeTelemetryDeliveryDiagnostics)
], PostHogLogsPushTarget.prototype, "diagnostics", void 0);
PostHogLogsPushTarget = __decorate([
    provide(LOGS_PUSH_TARGET),
    injectable()
], PostHogLogsPushTarget);

;

export { PostHogLogsPushTarget };
