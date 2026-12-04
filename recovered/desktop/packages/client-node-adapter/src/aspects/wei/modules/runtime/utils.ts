import { cpi_SystemPlatform } from '../../../../../../platform-interface/contract/cpi';
import { base_ClientRuntimePlatform } from '../../../../../../platform-interface/contract/base';



const toClientRuntimePlatform = (platform)=>{
    switch(platform){
        case cpi_SystemPlatform.MacOS:
            return base_ClientRuntimePlatform.MacOS;
        case cpi_SystemPlatform.Windows:
            return base_ClientRuntimePlatform.Windows;
        case cpi_SystemPlatform.Linux:
            return base_ClientRuntimePlatform.Linux;
    }
};

;

export { toClientRuntimePlatform };
