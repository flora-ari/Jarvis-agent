import { AuthorizationDiscoveryTrace } from '../../diagnostics';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { desktopConnectorIds } from '../../../../../../../../utils/src/desktop-connectors';
import { isCurrentPlatformConnector } from '../../utils';
import { base_ToolFileRoot } from '../../../../../../../../platform-interface/contract/base';
import { AUTOMATIC_DEVICE_TOOL_IDS } from '../../../../../../../../utils/src/desktop-connectors';
import { connectorOwnsTool } from '../../../../../../../../utils/src/desktop-connectors';
import { fileConnectorIds } from '../../utils';
import { getV1UsersMe } from '../../../../../../../../api-client/src/generated/sdk.gen';
import { CROSS_PLATFORM_INTERFACE } from '../../../../../../consts/identifiers';
import { AccountShellService } from '../../../account/index';
import { AdapterLogger } from '../../../../../../base/logger/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class ToolAuthorizationInitializer {
    async create(scope, legacy, trace = new AuthorizationDiscoveryTrace(this.logger)) {
        const { platform } = await this.readNative(trace.id, 'system.getSystemInfo', this.cpi.system.getSystemInfo());
        const registrations = await this.readNative(trace.id, 'tools.listToolRegistrations', this.cpi.tools.listToolRegistrations());
        if (registrations.length === 0) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Wait for the Native tool catalog before restoring local access.');
        }
        const knownConnectorIds = [
            ...new Set([
                ...desktopConnectorIds(platform),
                ...legacy?.connectorIds ?? []
            ])
        ].filter((id)=>isCurrentPlatformConnector(id, platform));
        const isNewUser = await this.isNewUser(scope, legacy, trace);
        if (!legacy || isNewUser) {
            // Without saved choices, both onboarding and supplemental drafts select
            // only Local Files. Saved onboarding choices, including an empty
            // selection, take precedence over these defaults.
            const defaultConnectorIds = legacy ? [] : [
                `${platform}_${base_ToolFileRoot.OtherFiles}`
            ];
            const connectorIds = (legacy?.connectorIds ?? defaultConnectorIds).filter((id)=>isCurrentPlatformConnector(id, platform));
            const previousAllowed = new Set(legacy?.toolIds ?? []);
            const authorization = Object.freeze({
                connectorIds: Object.freeze(connectorIds),
                excludedToolIds: Object.freeze(registrations.filter(({ id })=>!AUTOMATIC_DEVICE_TOOL_IDS.has(id) && !previousAllowed.has(id) && !defaultConnectorIds.some((connectorId)=>connectorOwnsTool(connectorId, id)) && knownConnectorIds.some((connectorId)=>connectorOwnsTool(connectorId, id))).map(({ id })=>id)),
                fileRoots: Object.freeze(legacy?.fileRoots ?? [
                    base_ToolFileRoot.OtherFiles
                ]),
                committed: false
            });
            return Object.freeze({
                authorization,
                effectiveAuthorization: null,
                knownConnectorIds: Object.freeze(knownConnectorIds),
                revision: 1,
                syncedRevision: 0
            });
        }
        const permissions = await this.readNative(trace.id, 'permissions.listPermissions', this.cpi.permissions.listPermissions(), []);
        const denied = permissions.filter(({ state })=>state === (/* inlined export .PermissionState.Denied */"denied") || state === (/* inlined export .PermissionState.Restricted */"restricted"));
        const previousAllowed = new Set(legacy?.toolIds ?? []);
        const excludedToolIds = registrations.filter(({ id, availability })=>!AUTOMATIC_DEVICE_TOOL_IDS.has(id) && !previousAllowed.has(id) && // Native can resolve per-tool grants more precisely than a connector's
            // composite status (e.g. Messages send vs. database access).
            availability !== (/* inlined export .ToolAvailabilityState.Available */"available") && // The four folder selections are explicitly restored together. A single
            // denied directory must not exclude fs.* shared by the other directories.
            !id.startsWith('fs.') && denied.some((permission)=>connectorOwnsTool(permission.id, id))).map(({ id })=>id);
        const connectorIds = knownConnectorIds.filter((id)=>!excludedToolIds.some((toolId)=>connectorOwnsTool(id, toolId)));
        const authorization = Object.freeze({
            connectorIds: Object.freeze([
                ...new Set([
                    ...fileConnectorIds(platform),
                    ...connectorIds
                ])
            ]),
            excludedToolIds: Object.freeze(excludedToolIds),
            fileRoots: Object.freeze(Object.values(base_ToolFileRoot)),
            committed: false
        });
        this.logger.info('tools.authorization', `prepared v2: mode=recovery tools=${registrations.length} excluded=${excludedToolIds.length} connectors=${authorization.connectorIds.length}`);
        return Object.freeze({
            authorization,
            effectiveAuthorization: null,
            knownConnectorIds: Object.freeze(knownConnectorIds),
            revision: 1,
            syncedRevision: 0
        });
    }
    async readNative(discoveryId, method, discovery, fallback) {
        const startedAt = performance.now();
        let timer;
        let timedOut = false;
        this.logger.info('tools.authorization', `native discovery: discovery_id=${discoveryId} method=${method} status=started timeout_ms=${(/* inlined export .NATIVE_AUTHORIZATION_DISCOVERY_TIMEOUT_MS */5000)}`);
        const deadline = new Promise((_resolve, reject)=>{
            timer = setTimeout(()=>{
                timedOut = true;
                reject(interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, `Native tool authorization discovery timed out in ${method}; local access initialization will retry.`));
            }, (/* inlined export .NATIVE_AUTHORIZATION_DISCOVERY_TIMEOUT_MS */5000));
            timer.unref();
        });
        try {
            // Only discovery is raced: late Native completion cannot publish an authorization.
            const result = await Promise.race([
                discovery,
                deadline
            ]);
            this.logger.info('tools.authorization', `native discovery: discovery_id=${discoveryId} method=${method} status=success duration_ms=${Math.round(performance.now() - startedAt)} timeout_ms=${(/* inlined export .NATIVE_AUTHORIZATION_DISCOVERY_TIMEOUT_MS */5000)}`);
            return result;
        } catch (error) {
            // Only the normalized code is safe to record; Native messages and causes may contain paths.
            const code = interface_error_InterfaceError(error).code;
            this.logger.warn('tools.authorization', `native discovery: discovery_id=${discoveryId} method=${method} status=${timedOut ? 'timeout' : 'failure'} duration_ms=${Math.round(performance.now() - startedAt)} timeout_ms=${(/* inlined export .NATIVE_AUTHORIZATION_DISCOVERY_TIMEOUT_MS */5000)} error_code=${code}${!timedOut && fallback !== undefined ? ' fallback=unknown' : ''}`);
            if (!timedOut && fallback !== undefined) {
                return fallback;
            }
            throw error;
        } finally{
            if (timer) {
                clearTimeout(timer);
            }
        }
    }
    async isNewUser(scope, legacy, trace) {
        if (legacy) {
            // A persisted v1 draft was written by onboarding, not by its empty read fallback.
            return !legacy.committed;
        }
        // A restored login may have interrupted onboarding before any draft was saved.
        // Only a saved selection or the profile can distinguish it from an upgrade.
        const session = this.account.currentUserSocketSession;
        if (!session || session.accountId !== scope.accountId || session.environment !== scope.environment || session.sessionGeneration !== scope.sessionGeneration) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.AuthRequired, 'The local connector account changed.');
        }
        const client = await trace.run('profile.client', async ()=>await this.account.createApiClient(session));
        // Includes the SDK response/body processing; this is not a network-only duration.
        const result = await trace.run('profile.read', async ()=>await getV1UsersMe({
                client,
                signal: AbortSignal.timeout(10000)
            }));
        if (!result.response?.ok || result.data?.id !== scope.accountId || typeof result.data.onboarding?.finished !== 'boolean') {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The onboarding status is unavailable; local access initialization will retry.');
        }
        return !result.data.onboarding.finished;
    }
}
__decorate([
    inject(CROSS_PLATFORM_INTERFACE),
    __metadata("design:type", typeof ICrossPlatformInterface === "undefined" ? Object : ICrossPlatformInterface)
], ToolAuthorizationInitializer.prototype, "cpi", void 0);
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof AccountShellService === "undefined" ? Object : AccountShellService)
], ToolAuthorizationInitializer.prototype, "account", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], ToolAuthorizationInitializer.prototype, "logger", void 0);
ToolAuthorizationInitializer = __decorate([
    injectable()
], ToolAuthorizationInitializer);

;

export { ToolAuthorizationInitializer };
