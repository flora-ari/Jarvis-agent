
/**
 * Public product URL schemes shared by the Desktop application composition
 * and its packaged Next.js build.
 *
 * @type {Readonly<Record<'dev' | 'staging' | 'prod', 'today' | 'today-canary'>>}
 */ const deep_link_public_config_DESKTOP_DEEP_LINK_BUILD_SCHEMES = Object.freeze({
    dev: 'today-canary',
    staging: 'today',
    prod: 'today'
});
const DESKTOP_PROTOCOL_CALLBACK_ARGUMENT = '--protocol-callback';
const DESKTOP_PROTOCOL_RESTORE_ARGUMENT = '--restore-protocols';

;

export { deep_link_public_config_DESKTOP_DEEP_LINK_BUILD_SCHEMES, DESKTOP_PROTOCOL_CALLBACK_ARGUMENT, DESKTOP_PROTOCOL_RESTORE_ARGUMENT };
