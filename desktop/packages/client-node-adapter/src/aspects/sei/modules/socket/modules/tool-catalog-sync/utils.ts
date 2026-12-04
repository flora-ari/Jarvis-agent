import { DEVICE_TOOL_EXECUTOR_TYPE } from './consts';
import * as external_node_crypto_ from 'node:crypto';




const sortJsonObjectKeys = (_key, value)=>{
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return value;
    }
    const record = value;
    return Object.fromEntries(Object.keys(record).sort().map((key)=>[
            key,
            record[key]
        ]));
};
const createToolCatalogSyncKey = (params, catalog)=>{
    const snapshot = JSON.stringify({
        accountId: params.accountId,
        environment: params.environment,
        sessionGeneration: params.sessionGeneration,
        apiBaseUrl: params.apiBaseUrl.replace(/\/+$/u, ''),
        deviceId: params.deviceId,
        trafficLane: params.trafficLane,
        appVersion: params.appVersion,
        clientPlatform: params.clientPlatform,
        revision: catalog.revision,
        // Include Native availability, which is not carried in the server manifest.
        registrations: catalog.registrations,
        connectors: catalog.connectorSnapshot.connectors
    }, sortJsonObjectKeys);
    return (0,external_node_crypto_.createHash)('sha256').update(snapshot).digest('hex');
};
const toManifestEntry = (registration)=>{
    const { description, enabled, id, inputSchema, outputSchema, parent, riskLevel, version } = registration;
    return {
        capabilityId: id,
        description,
        enabled,
        executorType: DEVICE_TOOL_EXECUTOR_TYPE,
        inputSchema,
        outputSchema,
        ...parent === undefined ? {} : {
            parent
        },
        riskLevel,
        version
    };
};
const toToolCatalogRequest = (catalog)=>({
        tools: catalog.registrations.map(toManifestEntry),
        connectorSnapshot: catalog.connectorSnapshot
    });
const toToolStateRequest = (catalog, catalogVersion)=>({
        catalogVersion,
        tools: catalog.registrations.map(({ id, enabled })=>({
                capabilityId: id,
                enabled
            })),
        connectorSnapshot: catalog.connectorSnapshot
    });
const isToolCatalogAcknowledged = (value)=>typeof value === 'object' && value !== null && 'success' in value && value.success === true;
const shouldRetryFullToolCatalog = (response, acknowledgement, catalogVersion)=>{
    if (response.status === 409) {
        return typeof acknowledgement === 'object' && acknowledgement !== null && 'code' in acknowledgement && acknowledgement.code === 'registry.catalog_not_ready';
    }
    if (!response.ok || !isToolCatalogAcknowledged(acknowledgement)) {
        return false;
    }
    const data = acknowledgement.data;
    return typeof data !== 'object' || data === null || !('catalogVersion' in data) || data.catalogVersion !== catalogVersion;
};

;

export { sortJsonObjectKeys, createToolCatalogSyncKey, toManifestEntry, toToolCatalogRequest, toToolStateRequest, isToolCatalogAcknowledged, shouldRetryFullToolCatalog };
