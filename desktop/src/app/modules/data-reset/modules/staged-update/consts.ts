
const STAGED_UPDATE_DISCARD_DIRECTORY = '.today-reset-discarded';
const STAGED_UPDATE_ERROR_CODES = new Set([
    'EACCES',
    'EBUSY',
    'EEXIST',
    'EIO',
    'EISDIR',
    'ELOOP',
    'EMFILE',
    'ENFILE',
    'ENOENT',
    'ENOSPC',
    'ENOTDIR',
    'ENOTEMPTY',
    'EPERM',
    'EROFS',
    'ETIMEDOUT',
    'EXDEV'
]);
const STAGED_UPDATE_SYSCALLS = new Set([
    'lstat',
    'mkdir',
    'readdir',
    'readlink',
    'realpath',
    'rename',
    'rmdir',
    'spawn',
    'unlink'
]);

;

export { STAGED_UPDATE_DISCARD_DIRECTORY, STAGED_UPDATE_ERROR_CODES, STAGED_UPDATE_SYSCALLS };
