
const ACCOUNT_OAUTH_LOG_CATEGORY = 'account.oauth';
const OAUTH_SCOPE = 'openid profile email offline_access';
const OAUTH_CALLBACK_LIMIT = 32 * 1024;
const OAUTH_CODE_LIMIT = 4096;
const OAUTH_CALLBACK_PARAMETERS = [
    'state',
    'code',
    'error',
    'error_description'
];

;

export { ACCOUNT_OAUTH_LOG_CATEGORY, OAUTH_SCOPE, OAUTH_CALLBACK_LIMIT, OAUTH_CODE_LIMIT, OAUTH_CALLBACK_PARAMETERS };
