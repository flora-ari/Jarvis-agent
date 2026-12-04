import * as __wp_1483 from 'yaml';


// These belong to the new process's live singleton lease, not the old profile.
const SINGLE_INSTANCE_FILES = [
    // Windows holds this handle without delete sharing until the process exits.
    'lockfile',
    'SingletonCookie',
    'SingletonLock',
    'SingletonSocket'
];
const UPDATE_CACHE_CLEANUP_ERROR_CODES = new Set([
    'EACCES',
    'EBUSY',
    'EIO',
    'EMFILE',
    'ENFILE',
    'ENOENT',
    'ENOSPC',
    'ENOTEMPTY',
    'EPERM',
    'EROFS'
]);

// EXTERNAL MODULE: ../../node_modules/.pnpm/yaml@2.8.3/node_modules/yaml/dist/index.js
var yaml_dist = __wp_1483;
;

export { SINGLE_INSTANCE_FILES, UPDATE_CACHE_CLEANUP_ERROR_CODES, yaml_dist };
