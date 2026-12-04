
const TOOL_INVOCATION_ANOMALY_LOG_ID = 'desktop_tool_invocation_anomaly';
const TOOL_ANOMALY_CATEGORIES = new Set([
    'queue_contention',
    'auth_overhead',
    'host_or_ipc_stall',
    'contract_or_runtime_bug',
    'tool_slow_or_hang',
    'caller_or_semantic_error',
    'expected_env_or_cancel'
]);
const TOOL_TIMEOUT_LAYERS = new Set([
    'queued',
    'worker_killed',
    'tool',
    'host_request',
    'serve_fallback',
    'aex_request',
    'node_deadline'
]);
const TOOL_ERROR_KINDS = new Set([
    'timeout',
    'cancelled',
    'not_implemented',
    'invalid_args',
    'nonzero_exit',
    'apple_event_denied',
    'permission_denied',
    'capability_disabled',
    'resource_exhausted',
    'native_bridge_error',
    'output_validation',
    'executor_unavailable',
    'executor_exited',
    'semantic_failure',
    'execution_error'
]);
const TOOL_ERROR_FINGERPRINTS = new Set([
    'timeout',
    'cancelled',
    'not_implemented',
    'invalid_args',
    'nonzero_exit',
    'apple_event_denied',
    'permission_denied',
    'capability_disabled',
    'resource_exhausted',
    'native_bridge_error',
    'output_validation',
    'executor_unavailable',
    'executor_exited',
    'semantic_failure',
    'execution_error',
    'location.not_authorized',
    'aex.rpc.timeout',
    'script.timeout',
    'native_bridge.execution_failed',
    'input.validation_failed',
    'output.validation_failed',
    'apple_event.denied',
    'tool.not_found',
    'executor.unavailable',
    'executor.exited',
    'node.deadline'
]);
const TOOL_INVOCATION_TOP_LEVEL_STRING_ATTRIBUTES = [
    'capability_id',
    'tool_parent',
    'status',
    'latency_profile',
    'latency_tier',
    'anomaly_category',
    'timeout_layer',
    'error_kind',
    'error_code',
    'error_fingerprint',
    'invocation_id'
];
const TOOL_INVOCATION_TOP_LEVEL_NUMBER_ATTRIBUTES = [
    'total_ms',
    'auth_ms',
    'native_ms',
    'queued_ms',
    'budget_ms',
    'budget_ratio',
    'inflight_total',
    'inflight_same_parent'
];
const MAX_IDENTIFIER_LENGTH = 128;
const CAPABILITY_SEGMENT_PATTERN = /^[a-z0-9_][A-Za-z0-9_]*$/;
const INVOCATION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
/**
 * Capability IDs come from remote invocation requests and become aggregation dimensions.
 * Allow dotted camelCase ASCII segments (for example `mail.messages.contentPreview.batchGet`)
 * while rejecting empty segments, leading capitals, whitespace, or arbitrary free text.
 */ const normalizeToolCapabilityId = (value)=>{
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_IDENTIFIER_LENGTH) {
        return 'invalid';
    }
    const segments = value.split('.');
    for (const segment of segments){
        if (!CAPABILITY_SEGMENT_PATTERN.test(segment)) {
            return 'invalid';
        }
    }
    return value;
};
/** Invocation IDs correlate Desktop telemetry with Cloud logs; fold malformed values. */ const normalizeToolInvocationId = (value)=>{
    if (typeof value !== 'string' || value.length === 0 || value.length > MAX_IDENTIFIER_LENGTH) {
        return 'invalid';
    }
    if (!INVOCATION_ID_PATTERN.test(value)) {
        return 'invalid';
    }
    return value;
};
const extractToolParent = (capabilityId)=>{
    const normalized = normalizeToolCapabilityId(capabilityId);
    const separatorIndex = normalized.indexOf('.');
    if (separatorIndex === -1) {
        return normalized;
    }
    return normalized.slice(0, separatorIndex);
};
const allowedToken = (value, allowlist)=>{
    if (typeof value !== 'string' || !allowlist.has(value)) {
        return undefined;
    }
    return value;
};
/** A bounded identity shared by local Issue throttling and Sentry grouping. */ const resolveDesktopToolAnomalyIdentity = (id, payload)=>{
    if (id !== TOOL_INVOCATION_ANOMALY_LOG_ID) {
        return undefined;
    }
    const capabilityId = normalizeToolCapabilityId(payload?.capability_id);
    const toolParent = extractToolParent(capabilityId);
    const anomalyCategory = allowedToken(payload?.anomaly_category, TOOL_ANOMALY_CATEGORIES) ?? 'unknown';
    const timeoutLayer = allowedToken(payload?.timeout_layer, TOOL_TIMEOUT_LAYERS);
    const errorKind = allowedToken(payload?.error_kind, TOOL_ERROR_KINDS);
    const errorFingerprint = allowedToken(payload?.error_fingerprint, TOOL_ERROR_FINGERPRINTS);
    const rawInvocationId = normalizeToolInvocationId(payload?.invocation_id);
    const invocationId = rawInvocationId === 'invalid' ? undefined : rawInvocationId;
    const detailKey = timeoutLayer ?? errorFingerprint ?? errorKind ?? 'unknown';
    return {
        capabilityId,
        toolParent,
        anomalyCategory,
        ...timeoutLayer === undefined ? {} : {
            timeoutLayer
        },
        ...errorKind === undefined ? {} : {
            errorKind
        },
        ...errorFingerprint === undefined ? {} : {
            errorFingerprint
        },
        ...invocationId === undefined ? {} : {
            invocationId
        },
        detailKey,
        key: JSON.stringify([
            'desktop-tool-v1',
            capabilityId,
            anomalyCategory,
            detailKey
        ])
    };
};

;

export { TOOL_INVOCATION_ANOMALY_LOG_ID, TOOL_ANOMALY_CATEGORIES, TOOL_TIMEOUT_LAYERS, TOOL_ERROR_KINDS, TOOL_ERROR_FINGERPRINTS, TOOL_INVOCATION_TOP_LEVEL_STRING_ATTRIBUTES, TOOL_INVOCATION_TOP_LEVEL_NUMBER_ATTRIBUTES, MAX_IDENTIFIER_LENGTH, CAPABILITY_SEGMENT_PATTERN, INVOCATION_ID_PATTERN, normalizeToolCapabilityId, normalizeToolInvocationId, extractToolParent, allowedToken, resolveDesktopToolAnomalyIdentity };
