import { createToolCatalogSyncKey } from './utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { SOCKET_TOOL_CATALOG_LOG_CATEGORY } from './consts';
import { toToolStateRequest } from './utils';
import { toToolCatalogRequest } from './utils';
import { shouldRetryFullToolCatalog } from './utils';
import { isToolCatalogAcknowledged } from './utils';
import { createBearerRequester } from '../../../../../../modules/session-bearer/request';
import { readJwtExpiry } from '../../../account/modules/authenticator/utils';
import { CROSS_PLATFORM_INTERFACE } from '../../../../../../consts/identifiers';
import { AdapterLogger } from '../../../../../../base/logger/index';
import { ToolAuthorizationService } from '../../../tool-authorization/index';
import { AccountShellService } from '../../../account/index';
import { CLIENT_NODE_TOOL_CATALOG_VERSION } from '../../../../../../consts/identifiers';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';














class SocketToolCatalogSync {
    invalidate() {
        this.invalidationEpoch += 1;
        this.lastAcknowledgedKey = null;
    }
    async sync(params) {
        try {
            await this.syncCurrent(params, this.invalidationEpoch);
        } catch (error) {
            // A failed replacement may already have changed the remote registry.
            this.lastAcknowledgedKey = null;
            throw error;
        }
    }
    async syncCurrent(params, invalidationEpoch) {
        const { signal } = params;
        const registrations = await this.cpi.tools.listToolRegistrations();
        const catalog = await this.authorization.projectCatalog(registrations, params);
        const key = createToolCatalogSyncKey(params, catalog);
        const assertCanSend = ()=>{
            catalog.assertCurrent();
            signal.throwIfAborted();
            if (invalidationEpoch !== this.invalidationEpoch) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The tool catalog connection changed.');
            }
        };
        assertCanSend();
        if (this.lastAcknowledgedKey === key) {
            this.logger.debug(SOCKET_TOOL_CATALOG_LOG_CATEGORY, 'unchanged tool catalog already acknowledged on this connection; skipping PUT');
            return;
        }
        this.lastAcknowledgedKey = null;
        const put = this.createAuthenticatedPut(params, await this.account.getRequestAcceptLanguage(), assertCanSend);
        const body = this.catalogVersion ? toToolStateRequest(catalog, this.catalogVersion) : toToolCatalogRequest(catalog);
        let response = await put(body);
        let acknowledgement = await this.readAcknowledgement(response);
        if (this.catalogVersion && shouldRetryFullToolCatalog(response, acknowledgement, this.catalogVersion)) {
            this.logger.warn(SOCKET_TOOL_CATALOG_LOG_CATEGORY, 'Tool-state catalog unavailable or acknowledgement version mismatch; retrying full tools.');
            response = await put(toToolCatalogRequest(catalog));
            acknowledgement = await this.readAcknowledgement(response);
        }
        if (!response.ok) {
            let code = base_InterfaceErrorCode.Unavailable;
            if (response.status === 401) {
                code = base_InterfaceErrorCode.AuthRequired;
            } else if (response.status === 404) {
                code = base_InterfaceErrorCode.NotFound;
            }
            throw interface_error_InterfaceError(code, `The tool catalog sync failed with HTTP ${response.status}.`);
        }
        if (!isToolCatalogAcknowledged(acknowledgement)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The server did not acknowledge the tool catalog and connector snapshot.');
        }
        catalog.assertCurrent();
        signal.throwIfAborted();
        if (this.catalogVersion && invalidationEpoch !== this.invalidationEpoch) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The tool catalog connection changed.');
        }
        await catalog.acknowledge();
        // A permission or connection change during the request requires a fresh upload.
        if (invalidationEpoch === this.invalidationEpoch) {
            this.lastAcknowledgedKey = key;
        }
    }
    createAuthenticatedPut(params, language, assertCanSend) {
        const { apiBaseUrl, deviceId, signal, trafficLane } = params;
        const endpoint = `${apiBaseUrl.replace(/\/+$/u, '')}/registry/devices/${encodeURIComponent(deviceId)}`;
        const headers = {
            'Accept-Language': language,
            'Content-Type': 'application/json',
            'X-App-Version': params.appVersion,
            'X-Client-Platform': params.clientPlatform,
            'X-Device-Id': deviceId,
            ...trafficLane ? {
                'X-Traffic-Lane': trafficLane
            } : {}
        };
        // The compact PUT and full catalog fallback form a single recovery operation.
        const request = createBearerRequester(params.getAccessToken);
        let sawUnauthorized = false;
        return async (body)=>{
            const path = 'catalogVersion' in body ? 'tool-state' : 'tools';
            const payload = JSON.stringify(body);
            return await request(async (token, retried)=>{
                const sentAt = Date.now();
                let response;
                try {
                    response = await globalThis.fetch(`${endpoint}/${path}`, {
                        body: payload,
                        headers: new Headers({
                            ...headers,
                            Authorization: `Bearer ${token}`
                        }),
                        method: 'PUT',
                        redirect: 'error',
                        signal
                    });
                } catch (error) {
                    throw interface_error_InterfaceError(error, 'The tool catalog sync could not reach the server.');
                }
                this.logger.info(SOCKET_TOOL_CATALOG_LOG_CATEGORY, `PUT /registry/devices/:deviceId/${path} (${body.tools.length} tools, auth_retry=${Number(retried)}) -> HTTP ${response.status}`);
                if (response.status === 401) {
                    this.logRejectedCredential(token, sentAt, params.preparationStartedAt, sawUnauthorized);
                    sawUnauthorized = true;
                }
                return response;
            }, {
                assertCurrent: assertCanSend,
                signal
            });
        };
    }
    logRejectedCredential(token, sentAt, preparationStartedAt, authRetryUsed) {
        const build = this.logsConfig?.desktopBuild;
        this.logger.warn(SOCKET_TOOL_CATALOG_LOG_CATEGORY, [
            'Rejected catalog credential:',
            `pid=${process.pid}`,
            `build=${build && /^[a-z0-9._-]{1,64}$/iu.test(build) ? build : 'unknown'}`,
            `channel=${this.logsConfig?.releaseChannel ?? 'unknown'}`,
            `sent_at=${sentAt}`,
            `jwt_expires_at=${readJwtExpiry(token) ?? 'unknown'}`,
            `elapsed_before_send_ms=${sentAt - preparationStartedAt}`,
            `auth_retry_used=${authRetryUsed}`
        ].join(' '));
    }
    async readAcknowledgement(response) {
        if (!response.ok && response.status !== 409) {
            // This path only consumes the status, including a terminal 401 after recovery.
            try {
                await response.body?.cancel();
            } catch  {
            // The request may have been aborted after the headers arrived.
            }
            return undefined;
        }
        try {
            return await response.json();
        } catch (error) {
            if (!response.ok) {
                return undefined;
            }
            throw interface_error_InterfaceError(error, 'The tool catalog sync acknowledgement is invalid.');
        }
    }
    constructor(){
        this.invalidationEpoch = 0;
        this.lastAcknowledgedKey = null;
    }
}
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], SocketToolCatalogSync.prototype, "cpi", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], SocketToolCatalogSync.prototype, "logger", void 0);
__decorate([
    inject(ToolAuthorizationService),
    __metadata("design:type", typeof ToolAuthorizationService === "undefined" ? Object : ToolAuthorizationService)
], SocketToolCatalogSync.prototype, "authorization", void 0);
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], SocketToolCatalogSync.prototype, "account", void 0);
__decorate([
    inject(CLIENT_NODE_TOOL_CATALOG_VERSION),
    optional_optional(),
    __metadata("design:type", String)
], SocketToolCatalogSync.prototype, "catalogVersion", void 0);
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], SocketToolCatalogSync.prototype, "logsConfig", void 0);
SocketToolCatalogSync = __decorate([
    injectable()
], SocketToolCatalogSync);

;

export { SocketToolCatalogSync };
