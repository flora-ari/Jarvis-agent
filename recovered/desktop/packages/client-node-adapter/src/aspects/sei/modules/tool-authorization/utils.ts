import { base_ToolFileRoot } from '../../../../../../platform-interface/contract/base';
import { isDesktopConnectorId } from '../../../../../../utils/src/desktop-connectors';
import { DESKTOP_CONNECTOR_CAPABILITIES } from '../../../../../../utils/src/desktop-connectors';
import { cpi_SystemPlatform } from '../../../../../../platform-interface/contract/cpi';
import * as external_node_crypto_ from 'node:crypto';






const toolAuthorizationScopeKey = (scope)=>{
    return (0,external_node_crypto_.createHash)('sha256').update(`${scope.environment}\0${scope.accountId}`).digest('hex');
};
const isValidConnectorId = (id)=>{
    return typeof id === 'string' && id.trim() === id && id.length > 0 && id.length <= (/* inlined export .MAX_CONNECTOR_ID_LENGTH */100);
};
const fileConnectorIds = (platform)=>{
    return Object.values(base_ToolFileRoot).map((root)=>`${platform}_${root}`);
};
const isCurrentPlatformConnector = (id, platform)=>{
    if (isDesktopConnectorId(id)) {
        return DESKTOP_CONNECTOR_CAPABILITIES[id].platform === platform;
    }
    for (const candidate of Object.values(cpi_SystemPlatform)){
        if (candidate !== platform && fileConnectorIds(candidate).includes(id)) {
            return false;
        }
    }
    return true;
};

;

export { toolAuthorizationScopeKey, isValidConnectorId, fileConnectorIds, isCurrentPlatformConnector };
