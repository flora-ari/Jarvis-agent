
const PRIMARY_COOKIE_NAMES = new Set([
    'better-auth.session_token',
    '__Secure-better-auth.session_token'
]);
const MULTI_COOKIE_PATTERN = /^(?:__Secure-)?better-auth\.session_token_multi-[a-z0-9_-]{1,256}$/u;

;

export { PRIMARY_COOKIE_NAMES, MULTI_COOKIE_PATTERN };
