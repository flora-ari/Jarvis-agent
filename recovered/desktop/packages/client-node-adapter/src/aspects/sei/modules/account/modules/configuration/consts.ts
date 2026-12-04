import { cpi_SystemPlatform } from '../../../../../../../../platform-interface/contract/cpi';



const ACCOUNT_CLIENT_PLATFORMS = {
    [cpi_SystemPlatform.Linux]: 'linux-client',
    [cpi_SystemPlatform.MacOS]: 'macos-client',
    [cpi_SystemPlatform.Windows]: 'windows-client'
};

;

export { ACCOUNT_CLIENT_PLATFORMS };
