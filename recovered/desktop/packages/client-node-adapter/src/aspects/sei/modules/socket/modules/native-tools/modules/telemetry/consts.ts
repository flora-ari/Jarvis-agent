
const NATIVE_TOOLS_TELEMETRY_LOGS = Symbol('NativeToolsTelemetryLogs');
const TOOL_INVOCATION_COUNT_METRIC = 'desktop.tool.invocation.count';
const TOOL_INVOCATION_DURATION_METRIC = 'desktop.tool.invocation.duration';
const TOOL_INVOCATION_QUEUE_WAIT_METRIC = 'desktop.tool.invocation.queue_wait';
const TOOL_INVOCATION_BUDGET_RATIO_METRIC = 'desktop.tool.invocation.budget_ratio';
const TOOL_LATENCY_THRESHOLDS_MS = {
    fast: {
        slow: 2000,
        critical: 5000
    },
    standard: {
        slow: 5000,
        critical: 12000
    },
    heavy_io: {
        slow: 10000,
        critical: 20000
    },
    long_running: {
        slow: 20000,
        critical: 45000
    }
};
const FAST_TOOL_PARENTS = new Set([
    'battery',
    'clipboard',
    'location',
    'system'
]);
const HEAVY_IO_TOOL_PARENTS = new Set([
    'mail',
    'imessage'
]);
const HEAVY_IO_CAPABILITY_IDS = new Set([
    'fs.copy',
    'fs.find',
    'fs.grep',
    'fs.move',
    'fs.ocr'
]);
const LONG_RUNNING_TOOL_PARENTS = new Set([
    'ghost',
    'script'
]);
const NEAR_BUDGET_RATIO_THRESHOLD = 0.6;
const NEAR_BUDGET_MIN_DURATION_MS = 3000;
const AUTH_OVERHEAD_THRESHOLD_MS = 1500;
const QUEUE_DOMINANT_RATIO_THRESHOLD = 0.5;
const TOOL_ISSUE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const TOOL_ISSUE_MAX_FINGERPRINTS = 128;

;

export { NATIVE_TOOLS_TELEMETRY_LOGS, TOOL_INVOCATION_COUNT_METRIC, TOOL_INVOCATION_DURATION_METRIC, TOOL_INVOCATION_QUEUE_WAIT_METRIC, TOOL_INVOCATION_BUDGET_RATIO_METRIC, TOOL_LATENCY_THRESHOLDS_MS, FAST_TOOL_PARENTS, HEAVY_IO_TOOL_PARENTS, HEAVY_IO_CAPABILITY_IDS, LONG_RUNNING_TOOL_PARENTS, NEAR_BUDGET_RATIO_THRESHOLD, NEAR_BUDGET_MIN_DURATION_MS, AUTH_OVERHEAD_THRESHOLD_MS, QUEUE_DOMINANT_RATIO_THRESHOLD, TOOL_ISSUE_LIMIT_WINDOW_MS, TOOL_ISSUE_MAX_FINGERPRINTS };
