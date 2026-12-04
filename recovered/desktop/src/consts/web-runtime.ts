import { base_RuntimeEnvironment } from '../../packages/platform-interface/contract/base';



const DESKTOP_WEB_RUNTIME_ORIGINS = {
    [base_RuntimeEnvironment.Development]: 'http://today-desktop-dev.localhost',
    [base_RuntimeEnvironment.Staging]: 'http://today-desktop-staging.localhost',
    [base_RuntimeEnvironment.Production]: 'http://today-desktop.localhost'
};

;

export { DESKTOP_WEB_RUNTIME_ORIGINS };
