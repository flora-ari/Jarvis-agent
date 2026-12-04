
const MAXIMUM_PENDING_RUNTIME_REQUESTS = 64;
const PLATFORM_HOST_SAFE_ERROR_CODES = new Set([
    'EACCES',
    'EAGAIN',
    'EBADF',
    'EBUSY',
    'ECONNRESET',
    'EEXIST',
    'EINVAL',
    'EIO',
    'EMFILE',
    'ENFILE',
    'ENOENT',
    'ENOEXEC',
    'ENOMEM',
    'ENOTDIR',
    'EPERM',
    'EPIPE',
    'ESRCH',
    'ETIMEDOUT',
    'UNKNOWN'
]);
const PLATFORM_HOST_SAFE_EXIT_SIGNALS = new Set([
    'SIGABRT',
    'SIGALRM',
    'SIGBREAK',
    'SIGBUS',
    'SIGFPE',
    'SIGHUP',
    'SIGILL',
    'SIGINT',
    'SIGKILL',
    'SIGPIPE',
    'SIGQUIT',
    'SIGSEGV',
    'SIGSYS',
    'SIGTERM',
    'SIGTRAP',
    'SIGUSR1',
    'SIGUSR2',
    'SIGXCPU',
    'SIGXFSZ'
]);
const PLATFORM_HOST_SAFE_RPC_ERROR_CODES = new Set([
    -32700,
    -32600,
    -32601,
    -32602,
    -32603,
    -32000
]);
const PLATFORM_HOST_NUMERIC_VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:\.\d{1,4})?$/u;
const PLATFORM_HOST_JSON_STRUCTURE_SCAN_LIMIT = 65536;
const PLATFORM_HOST_JSON_STRUCTURE_DEPTH_LIMIT = 256;
const PLATFORM_HOST_JSON_CHARACTER_CLASSES = Object.freeze({
    '{': 'object_open',
    '}': 'object_close',
    '[': 'array_open',
    ']': 'array_close',
    '"': 'quote',
    '\\': 'escape',
    ':': 'separator',
    ',': 'separator'
});

;

export { MAXIMUM_PENDING_RUNTIME_REQUESTS, PLATFORM_HOST_SAFE_ERROR_CODES, PLATFORM_HOST_SAFE_EXIT_SIGNALS, PLATFORM_HOST_SAFE_RPC_ERROR_CODES, PLATFORM_HOST_NUMERIC_VERSION, PLATFORM_HOST_JSON_STRUCTURE_SCAN_LIMIT, PLATFORM_HOST_JSON_STRUCTURE_DEPTH_LIMIT, PLATFORM_HOST_JSON_CHARACTER_CLASSES };
