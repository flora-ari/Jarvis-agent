import { base_RuntimeEnvironment as RuntimeEnvironment } from '../../packages/platform-interface/contract/base';
import { account_ACCOUNT_CONFIG as ACCOUNT_CONFIG } from './account';
export const API_BASE_URLS = {
    [RuntimeEnvironment.Development]: ACCOUNT_CONFIG[RuntimeEnvironment.Development].apiBaseUrl,
    [RuntimeEnvironment.Staging]: ACCOUNT_CONFIG[RuntimeEnvironment.Staging].apiBaseUrl,
    [RuntimeEnvironment.Production]: ACCOUNT_CONFIG[RuntimeEnvironment.Production].apiBaseUrl,
};
