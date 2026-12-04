
const WINDOWS_CRASH_MONITOR_NAME = 'TodayWindowsCrashMonitor.exe';
const WINDOWS_CRASH_MONITOR_OPT_IN_ENV = 'TODAY_ENABLE_WINDOWS_CRASH_MONITOR';
const WINDOWS_RUNTIME_DUMP_HELPER_NAME = 'createdump.exe';
const NATIVE_FATAL_STDERR_MAX_BYTES = 64 * 1024;
const NATIVE_DUMP_MAX_BYTES = 500 * 1024 * 1024;
const NATIVE_DUMP_MAX_RECORDS = 4;
const NATIVE_DUMP_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const NATIVE_DUMP_SETTLING_MS = 30000;
// The monitor polls every 250 ms and gives its worker 5 seconds.
const NATIVE_STARTUP_STDOUT_CAPTURE_WAIT_MS = 6000;
const NATIVE_DUMP_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const NATIVE_DUMP_MANIFEST = /^([0-9a-f-]{36})\.json$/u;
const NATIVE_CAPTURE_WORKER_STAGES = [
    'worker_request',
    'open_process',
    'create_dump',
    'write_dump',
    'dump_size'
];
const NATIVE_CAPTURE_FAILURE_STAGES = [
    'worker_request',
    'open_process',
    'create_dump',
    'write_dump',
    'seek_dump',
    'write_dump_file',
    'dump_size',
    'prepare_worker',
    'create_job',
    'configure_job',
    'create_worker',
    'assign_worker',
    'resume_worker',
    'wait_worker',
    'worker_exit',
    'inspect_dump',
    'publish_dump',
    'capture_budget',
    'launch_disarmed',
    'open_thread',
    'thread_context'
];

;

export { WINDOWS_CRASH_MONITOR_NAME, WINDOWS_CRASH_MONITOR_OPT_IN_ENV, WINDOWS_RUNTIME_DUMP_HELPER_NAME, NATIVE_FATAL_STDERR_MAX_BYTES, NATIVE_DUMP_MAX_BYTES, NATIVE_DUMP_MAX_RECORDS, NATIVE_DUMP_MAX_AGE_MS, NATIVE_DUMP_SETTLING_MS, NATIVE_STARTUP_STDOUT_CAPTURE_WAIT_MS, NATIVE_DUMP_UUID, NATIVE_DUMP_MANIFEST, NATIVE_CAPTURE_WORKER_STAGES, NATIVE_CAPTURE_FAILURE_STAGES };
