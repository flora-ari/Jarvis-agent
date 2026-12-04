import { NODE_TELEMETRY_SDK_TIMEOUT_MS } from '../../../telemetry-delivery/index';
import { interface_error_InterfaceError } from '../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../platform-interface/contract/base';
import { resolveSentryEnvironment } from '../../utils';
import { makeRetryingNodeSentryTransport } from '../../../telemetry-delivery/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../../../consts/identifiers';
import { NODE_TELEMETRY_DIAGNOSTICS } from '../../../telemetry-delivery/consts';
import { diagnostics_NodeTelemetryDeliveryDiagnostics as NodeTelemetryDeliveryDiagnostics } from '../../../telemetry-delivery/diagnostics';
import { initWithoutDefaultIntegrations as sdk_initWithoutDefaultIntegrations } from '@sentry/node-core';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';












class LogsSentryClient {
    get region() {
        return this.config.region;
    }
    get flushTimeoutMs() {
        // Standalone startup and crash reporters already own a shorter reporting deadline.
        return this.diagnostics ? NODE_TELEMETRY_SDK_TIMEOUT_MS : 5000;
    }
    resolve(environment) {
        const profile = this.config.sentry?.[environment];
        if (!profile || profile.dsn.trim().length === 0) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Sentry ingestion is not configured for the current environment.');
        }
        const key = `${environment}:${profile.dsn}`;
        const existing = this.clients.get(key);
        if (existing) {
            return existing;
        }
        const client = sdk_initWithoutDefaultIntegrations({
            dsn: profile.dsn,
            enableLogs: true,
            enableMetrics: true,
            environment: resolveSentryEnvironment(environment),
            includeServerName: false,
            integrations: [
                {
                    name: 'DesktopReleaseRegion',
                    processEvent: (event)=>({
                            ...event,
                            tags: {
                                ...event.tags,
                                region: this.region
                            }
                        })
                }
            ],
            // This client sends telemetry directly. Registering ESM hooks can stall packaged Electron.
            registerEsmLoaderHooks: false,
            release: this.config.appVersion,
            sendDefaultPii: false,
            transport: makeRetryingNodeSentryTransport((failure)=>{
                this.diagnostics?.record('sentry', environment, failure);
            }, this.lifetime.signal),
            beforeSend: (event)=>({
                    ...event,
                    tags: {
                        ...event.tags,
                        region: this.region
                    }
                }),
            beforeSendTransaction: (event)=>({
                    ...event,
                    tags: {
                        ...event.tags,
                        region: this.region
                    }
                }),
            beforeSendSpan: (span)=>({
                    ...span,
                    data: {
                        ...span.data,
                        region: this.region
                    }
                }),
            beforeSendLog: (log)=>({
                    ...log,
                    attributes: {
                        ...log.attributes,
                        region: this.region
                    }
                }),
            beforeSendMetric: (metric)=>({
                    ...metric,
                    attributes: {
                        ...metric.attributes,
                        region: this.region
                    }
                })
        });
        if (!client) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Sentry could not be initialized.');
        }
        this.clients.set(key, client);
        return client;
    }
    dispose() {
        this.lifetime.abort();
        this.lifetime = new AbortController();
        for (const client of this.clients.values()){
            this.closeClient(client);
        }
        this.clients.clear();
    }
    async closeClient(client) {
        try {
            await client.close(1000);
        } catch  {
        // Telemetry must never recursively report its own shutdown failure.
        }
    }
    constructor(){
        this.lifetime = new AbortController();
        this.clients = new Map();
    }
}
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], LogsSentryClient.prototype, "config", void 0);
__decorate([
    inject(NODE_TELEMETRY_DIAGNOSTICS),
    optional_optional(),
    __metadata("design:type", typeof NodeTelemetryDeliveryDiagnostics === "undefined" ? Object : NodeTelemetryDeliveryDiagnostics)
], LogsSentryClient.prototype, "diagnostics", void 0);
LogsSentryClient = __decorate([
    injectable()
], LogsSentryClient);

;

export { LogsSentryClient };
