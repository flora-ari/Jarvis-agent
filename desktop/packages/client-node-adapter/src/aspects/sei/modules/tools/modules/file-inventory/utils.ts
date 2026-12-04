import { base_ToolFileRoot } from '../../../../../../../../platform-interface/contract/base';



const fileInventoryConnectorId = (platform, root)=>`${platform}_${root}`;
/** Catalog IDs can change without changing the explicitly authorized Native roots. */ const authorizedFileInventoryRoots = (authorization, platform)=>{
    if (!authorization.committed) {
        return [];
    }
    return [
        ...new Set(authorization.fileRoots)
    ].filter((root)=>authorization.connectorIds.includes(fileInventoryConnectorId(platform, root)) || root === base_ToolFileRoot.OtherFiles && authorization.connectorIds.includes(`${platform}_filesystem`));
};

;

export { fileInventoryConnectorId, authorizedFileInventoryRoots };
