import { normalizeToolCapabilityId } from '../../../../../logs/modules/tool-invocation-diagnostics/identity';
import { HEAVY_IO_CAPABILITY_IDS } from './consts';
import { extractToolParent } from '../../../../../logs/modules/tool-invocation-diagnostics/identity';
import { FAST_TOOL_PARENTS } from './consts';
import { HEAVY_IO_TOOL_PARENTS } from './consts';
import { LONG_RUNNING_TOOL_PARENTS } from './consts';
import { TOOL_TIMEOUT_LAYERS } from '../../../../../logs/modules/tool-invocation-diagnostics/identity';
import { TOOL_LATENCY_THRESHOLDS_MS } from './consts';
import { normalizeToolInvocationId } from '../../../../../logs/modules/tool-invocation-diagnostics/identity';
import { base_LogLevel } from '../../../../../../../../../../platform-interface/contract/base';
import { TOOL_INVOCATION_COUNT_METRIC } from './consts';
import { TOOL_INVOCATION_DURATION_METRIC } from './consts';
import { TOOL_INVOCATION_BUDGET_RATIO_METRIC } from './consts';
import { TOOL_INVOCATION_QUEUE_WAIT_METRIC } from './consts';





const SAFE_ERROR_CODE_PATTERN = /^[A-Za-z0-9_.-]{1,64}$/;
const HOST_STALL_TIMEOUT_LAYERS = new Set([
    'aex_request',
    'serve_fallback',
    'host_request',
    'node_deadline'
]);
const telemetry_utils_isRecord = (value)=>typeof value === 'object' && value !== null && !Array.isArray(value);
const nonNegativeInteger = (value)=>{
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return undefined;
    }
    return Math.max(0, Math.round(value));
};
const nonNegativeFinite = (value)=>{
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        return undefined;
    }
    return Math.round(value);
};
const sanitizeErrorCode = (value)=>{
    if (value === undefined) {
        return undefined;
    }
    if (SAFE_ERROR_CODE_PATTERN.test(value)) {
        return value;
    }
    return 'UNKNOWN';
};
const resolveLatencyProfile = (capabilityId)=>{
    const normalized = normalizeToolCapabilityId(capabilityId);
    if (HEAVY_IO_CAPABILITY_IDS.has(normalized)) {
        return 'heavy_io';
    }
    const parent = extractToolParent(normalized);
    if (FAST_TOOL_PARENTS.has(parent)) {
        return 'fast';
    }
    if (HEAVY_IO_TOOL_PARENTS.has(parent)) {
        return 'heavy_io';
    }
    if (LONG_RUNNING_TOOL_PARENTS.has(parent)) {
        return 'long_running';
    }
    return 'standard';
};
const extractTimeoutDetails = (details)=>{
    if (!telemetry_utils_isRecord(details)) {
        return undefined;
    }
    const rawLayer = details['timeoutLayer'];
    if (typeof rawLayer !== 'string' || !TOOL_TIMEOUT_LAYERS.has(rawLayer)) {
        return undefined;
    }
    const budgetMs = nonNegativeFinite(details['budgetMs']);
    const elapsedMs = nonNegativeFinite(details['elapsedMs']);
    const queuedMs = nonNegativeFinite(details['queuedMs']);
    const rawAccepted = details['nativeAccepted'];
    const nativeAccepted = typeof rawAccepted === 'boolean' ? rawAccepted : undefined;
    return {
        timeoutLayer: rawLayer,
        ...budgetMs === undefined ? {} : {
            budgetMs
        },
        ...elapsedMs === undefined ? {} : {
            elapsedMs
        },
        ...queuedMs === undefined ? {} : {
            queuedMs
        },
        ...nativeAccepted === undefined ? {} : {
            nativeAccepted
        }
    };
};
const extractSemanticDiagnosticMessage = (dict)=>{
    for (const key of [
        'detail',
        'error',
        'message',
        'content'
    ]){
        const value = dict[key];
        if (typeof value === 'string' && value.length > 0) {
            return value;
        }
    }
    const content = dict['content'];
    if (Array.isArray(content)) {
        for (const item of content){
            if (telemetry_utils_isRecord(item) && item['type'] === 'text' && typeof item['text'] === 'string' && item['text'].length > 0) {
                return item['text'];
            }
        }
    }
    return '';
};
const extractSemanticFailure = (data)=>{
    if (!telemetry_utils_isRecord(data)) {
        return undefined;
    }
    const hostReportedError = data['isError'] === true;
    const succeeded = typeof data['success'] === 'boolean' ? data['success'] : typeof data['ok'] === 'boolean' ? data['ok'] : undefined;
    if (hostReportedError || succeeded === false) {
        const rawCode = data['code'];
        const rawError = data['error'];
        let code;
        if (typeof rawCode === 'string' && rawCode.length > 0) {
            code = rawCode;
        } else if (typeof rawError === 'string' && SAFE_ERROR_CODE_PATTERN.test(rawError)) {
            code = rawError;
        }
        return {
            ...code === undefined ? {} : {
                code
            },
            message: extractSemanticDiagnosticMessage(data)
        };
    }
    const exitCode = data['exitCode'];
    if (typeof exitCode === 'number' && Number.isFinite(exitCode) && exitCode !== 0) {
        return {
            code: 'NONZERO_EXIT',
            message: `Tool exited with code ${exitCode}`
        };
    }
    return undefined;
};
const classifyErrorKind = (code, message, timeoutDetails, isSemantic = false)=>{
    const loweredCode = (code ?? '').toLowerCase();
    const loweredMessage = message.toLowerCase();
    if (loweredCode === 'resource_exhausted' || loweredCode === 'limit_exceeded') {
        return 'resource_exhausted';
    }
    if (loweredCode.includes('cancel') || loweredMessage.includes('cancel')) {
        return 'cancelled';
    }
    if (loweredCode === 'capability_disabled' || loweredCode === 'permission_required') {
        return 'capability_disabled';
    }
    if (loweredCode === 'invalid_args' || loweredCode === 'invalid_capability_args') {
        return 'invalid_args';
    }
    if (loweredCode === 'not_implemented' || loweredCode === 'tool_not_found' || loweredMessage.includes('tool not found')) {
        return 'not_implemented';
    }
    if (timeoutDetails !== undefined || loweredCode.includes('timeout') || loweredMessage.includes('timed out') || loweredMessage.includes('timeout')) {
        return 'timeout';
    }
    if (loweredCode === 'nonzero_exit' || loweredMessage.includes('exited with code')) {
        return 'nonzero_exit';
    }
    if (loweredMessage.includes('native tool executor is unavailable')) {
        return 'executor_unavailable';
    }
    if (loweredMessage.includes('native tool executor exited')) {
        return 'executor_exited';
    }
    if (loweredMessage.includes('output validation failed') || loweredMessage.includes('expected array, received null')) {
        return 'output_validation';
    }
    if (loweredMessage.includes('appleevent') || loweredMessage.includes('apple event') || loweredMessage.includes('not authorized to send apple events') || loweredMessage.includes('automation')) {
        return 'apple_event_denied';
    }
    if (loweredCode === 'permission_denied' || loweredMessage.includes('not authorized') || loweredMessage.includes('permission') || loweredMessage.includes('operation not permitted') || loweredMessage.includes('tcc')) {
        return 'permission_denied';
    }
    if (loweredMessage.includes('native bridge') || loweredMessage.includes('today-mac-native-bridge')) {
        return 'native_bridge_error';
    }
    if (isSemantic) {
        return 'semantic_failure';
    }
    return 'execution_error';
};
const classifyErrorFingerprint = (errorKind, message, timeoutDetails)=>{
    const lowered = message.toLowerCase();
    if (timeoutDetails?.timeoutLayer === 'node_deadline') {
        return 'node.deadline';
    }
    if (errorKind === 'executor_unavailable') {
        return 'executor.unavailable';
    }
    if (errorKind === 'executor_exited') {
        return 'executor.exited';
    }
    if (lowered.includes('location not authorized')) {
        return 'location.not_authorized';
    }
    if (lowered.includes('aex rpc') && (lowered.includes('timed out') || lowered.includes('timeout'))) {
        return 'aex.rpc.timeout';
    }
    if (lowered.includes('script timed out')) {
        return 'script.timeout';
    }
    if (lowered.includes('native bridge') || lowered.includes('today-mac-native-bridge')) {
        return 'native_bridge.execution_failed';
    }
    if (lowered.includes('input validation failed')) {
        return 'input.validation_failed';
    }
    if (lowered.includes('output validation failed') || lowered.includes('expected array, received null')) {
        return 'output.validation_failed';
    }
    if (lowered.includes('not authorized to send apple events') || lowered.includes('automation')) {
        return 'apple_event.denied';
    }
    if (lowered.includes('tool not found')) {
        return 'tool.not_found';
    }
    return errorKind;
};
const classifyLatencyTier = (profile, totalMs, budgetMs)=>{
    const thresholds = TOOL_LATENCY_THRESHOLDS_MS[profile];
    if (totalMs >= thresholds.critical) {
        return 'critical_slow';
    }
    if (totalMs >= thresholds.slow) {
        return 'slow';
    }
    if (budgetMs > 0 && totalMs >= (/* inlined export .NEAR_BUDGET_MIN_DURATION_MS */3000) && totalMs / budgetMs >= (/* inlined export .NEAR_BUDGET_RATIO_THRESHOLD */0.6)) {
        return 'near_budget';
    }
    return 'normal';
};
const classifyAnomaly = (input)=>{
    const { status, latencyTier, totalMs, authMs, errorKind, timeoutDetails } = input;
    const hasAuthOverhead = authMs !== undefined && authMs >= (/* inlined export .AUTH_OVERHEAD_THRESHOLD_MS */1500);
    if (status === 'cancelled') {
        return {
            category: 'expected_env_or_cancel',
            shouldReportLog: false,
            shouldReportIssue: false
        };
    }
    if (status === 'denied') {
        if (hasAuthOverhead) {
            return {
                category: 'auth_overhead',
                shouldReportLog: true,
                shouldReportIssue: false
            };
        }
        return {
            category: 'expected_env_or_cancel',
            shouldReportLog: false,
            shouldReportIssue: false
        };
    }
    if (status === 'timeout') {
        const queuedMs = timeoutDetails?.queuedMs;
        const queueDominated = timeoutDetails?.timeoutLayer === 'queued' || queuedMs !== undefined && totalMs > 0 && queuedMs / totalMs >= (/* inlined export .QUEUE_DOMINANT_RATIO_THRESHOLD */0.5);
        if (queueDominated) {
            return {
                category: 'queue_contention',
                shouldReportLog: true,
                shouldReportIssue: false
            };
        }
        if (timeoutDetails?.timeoutLayer === 'node_deadline' && timeoutDetails.nativeAccepted === false) {
            return {
                category: 'auth_overhead',
                shouldReportLog: true,
                shouldReportIssue: true
            };
        }
        if (timeoutDetails !== undefined && HOST_STALL_TIMEOUT_LAYERS.has(timeoutDetails.timeoutLayer)) {
            return {
                category: 'host_or_ipc_stall',
                shouldReportLog: true,
                shouldReportIssue: true
            };
        }
        const unqueuedWorkerKill = timeoutDetails?.timeoutLayer === 'worker_killed' && (queuedMs === undefined || queuedMs === 0);
        return {
            category: 'tool_slow_or_hang',
            shouldReportLog: true,
            shouldReportIssue: unqueuedWorkerKill
        };
    }
    if (status === 'failure' || status === 'semantic_failure') {
        if (errorKind === 'executor_unavailable' || errorKind === 'executor_exited') {
            return {
                category: 'host_or_ipc_stall',
                shouldReportLog: true,
                shouldReportIssue: true
            };
        }
        if (errorKind === 'not_implemented' || errorKind === 'output_validation' || errorKind === 'native_bridge_error') {
            return {
                category: 'contract_or_runtime_bug',
                shouldReportLog: true,
                shouldReportIssue: true
            };
        }
        if (errorKind === 'resource_exhausted') {
            return {
                category: 'expected_env_or_cancel',
                shouldReportLog: true,
                shouldReportIssue: false
            };
        }
        if (errorKind === 'permission_denied' || errorKind === 'apple_event_denied' || errorKind === 'capability_disabled') {
            if (hasAuthOverhead) {
                return {
                    category: 'auth_overhead',
                    shouldReportLog: true,
                    shouldReportIssue: false
                };
            }
            return {
                category: 'expected_env_or_cancel',
                shouldReportLog: false,
                shouldReportIssue: false
            };
        }
        if (errorKind === 'invalid_args' || errorKind === 'nonzero_exit' || errorKind === 'semantic_failure' || status === 'semantic_failure') {
            return {
                category: 'caller_or_semantic_error',
                shouldReportLog: true,
                shouldReportIssue: false
            };
        }
        return {
            category: 'contract_or_runtime_bug',
            shouldReportLog: true,
            shouldReportIssue: true
        };
    }
    if (hasAuthOverhead) {
        return {
            category: 'auth_overhead',
            shouldReportLog: true,
            shouldReportIssue: false
        };
    }
    if (latencyTier !== 'normal') {
        return {
            category: 'tool_slow_or_hang',
            shouldReportLog: true,
            shouldReportIssue: false
        };
    }
    return {
        shouldReportLog: false,
        shouldReportIssue: false
    };
};
const classifyToolInvocation = (sample)=>{
    const capabilityId = normalizeToolCapabilityId(sample.capabilityId);
    const toolParent = extractToolParent(capabilityId);
    const invocationId = normalizeToolInvocationId(sample.invocationId);
    const totalMs = nonNegativeInteger(sample.totalMs) ?? 0;
    const authMs = nonNegativeInteger(sample.authMs);
    const nativeMs = nonNegativeInteger(sample.nativeMs);
    const budgetMs = nonNegativeInteger(sample.budgetMs) ?? 0;
    const inflightTotal = Math.max(1, nonNegativeInteger(sample.inflightTotal) ?? 1);
    const inflightSameParent = Math.max(1, nonNegativeInteger(sample.inflightSameParent) ?? 1);
    const latencyProfile = resolveLatencyProfile(capabilityId);
    const latencyTier = classifyLatencyTier(latencyProfile, totalMs, budgetMs);
    const budgetRatio = budgetMs > 0 ? Math.round(totalMs / budgetMs * 1000) / 1000 : undefined;
    let status = 'success';
    let errorCode;
    let errorKind;
    let errorFingerprint;
    let timeoutDetails;
    if (sample.result.success) {
        const semanticFailure = extractSemanticFailure(sample.result.data);
        if (semanticFailure !== undefined) {
            status = 'semantic_failure';
            errorCode = sanitizeErrorCode(semanticFailure.code);
            errorKind = classifyErrorKind(semanticFailure.code, semanticFailure.message, undefined, true);
            errorFingerprint = classifyErrorFingerprint(errorKind, semanticFailure.message);
        }
    } else {
        const error = sample.result.error;
        const rawCode = error?.code;
        const rawMessage = error?.message ?? '';
        timeoutDetails = extractTimeoutDetails(error?.details);
        errorCode = sanitizeErrorCode(rawCode);
        errorKind = classifyErrorKind(rawCode, rawMessage, timeoutDetails, false);
        errorFingerprint = classifyErrorFingerprint(errorKind, rawMessage, timeoutDetails);
        if (errorKind === 'cancelled') {
            status = 'cancelled';
        } else if (errorKind === 'timeout') {
            status = 'timeout';
        } else if (errorKind === 'capability_disabled' || errorKind === 'permission_denied' || errorKind === 'apple_event_denied') {
            status = 'denied';
        } else {
            status = 'failure';
        }
    }
    const decision = classifyAnomaly({
        status,
        latencyTier,
        totalMs,
        ...authMs === undefined ? {} : {
            authMs
        },
        ...errorKind === undefined ? {} : {
            errorKind
        },
        ...timeoutDetails === undefined ? {} : {
            timeoutDetails
        }
    });
    const logLevel = decision.shouldReportIssue ? base_LogLevel.Error : base_LogLevel.Warning;
    const metricAttributes = {
        capability_id: capabilityId,
        tool_parent: toolParent,
        status,
        latency_profile: latencyProfile,
        latency_tier: latencyTier,
        anomaly_category: decision.category ?? 'none',
        timeout_layer: timeoutDetails?.timeoutLayer ?? 'none',
        error_kind: errorKind ?? 'none'
    };
    const metrics = [
        {
            name: TOOL_INVOCATION_COUNT_METRIC,
            type: 'counter',
            value: 1
        },
        {
            name: TOOL_INVOCATION_DURATION_METRIC,
            type: 'distribution',
            value: totalMs,
            unit: 'millisecond'
        }
    ];
    if (budgetRatio !== undefined) {
        metrics.push({
            name: TOOL_INVOCATION_BUDGET_RATIO_METRIC,
            type: 'distribution',
            value: budgetRatio
        });
    }
    if (timeoutDetails?.queuedMs !== undefined && timeoutDetails.queuedMs > 0) {
        metrics.push({
            name: TOOL_INVOCATION_QUEUE_WAIT_METRIC,
            type: 'distribution',
            value: timeoutDetails.queuedMs,
            unit: 'millisecond'
        });
    }
    const anomalyPayload = {
        capability_id: capabilityId,
        tool_parent: toolParent,
        invocation_id: invocationId,
        status,
        latency_profile: latencyProfile,
        latency_tier: latencyTier,
        total_ms: totalMs,
        budget_ms: budgetMs,
        inflight_total: inflightTotal,
        inflight_same_parent: inflightSameParent
    };
    if (decision.category !== undefined) {
        anomalyPayload.anomaly_category = decision.category;
    }
    if (authMs !== undefined) {
        anomalyPayload.auth_ms = authMs;
    }
    if (nativeMs !== undefined) {
        anomalyPayload.native_ms = nativeMs;
    }
    if (budgetRatio !== undefined) {
        anomalyPayload.budget_ratio = budgetRatio;
    }
    if (errorCode !== undefined) {
        anomalyPayload.error_code = errorCode;
    }
    if (errorKind !== undefined) {
        anomalyPayload.error_kind = errorKind;
    }
    if (errorFingerprint !== undefined) {
        anomalyPayload.error_fingerprint = errorFingerprint;
    }
    if (timeoutDetails !== undefined) {
        anomalyPayload.timeout_layer = timeoutDetails.timeoutLayer;
        if (timeoutDetails.queuedMs !== undefined) {
            anomalyPayload.queued_ms = timeoutDetails.queuedMs;
        }
        if (timeoutDetails.budgetMs !== undefined) {
            anomalyPayload.timeout_budget_ms = timeoutDetails.budgetMs;
        }
        if (timeoutDetails.elapsedMs !== undefined) {
            anomalyPayload.timeout_elapsed_ms = timeoutDetails.elapsedMs;
        }
        if (timeoutDetails.nativeAccepted !== undefined) {
            anomalyPayload.native_accepted = timeoutDetails.nativeAccepted;
        }
    }
    return {
        capabilityId,
        toolParent,
        invocationId,
        status,
        latencyProfile,
        latencyTier,
        ...decision.category === undefined ? {} : {
            anomalyCategory: decision.category
        },
        ...errorCode === undefined ? {} : {
            errorCode
        },
        ...errorKind === undefined ? {} : {
            errorKind
        },
        ...errorFingerprint === undefined ? {} : {
            errorFingerprint
        },
        ...timeoutDetails === undefined ? {} : {
            timeoutDetails
        },
        totalMs,
        ...authMs === undefined ? {} : {
            authMs
        },
        ...nativeMs === undefined ? {} : {
            nativeMs
        },
        budgetMs,
        ...budgetRatio === undefined ? {} : {
            budgetRatio
        },
        inflightTotal,
        inflightSameParent,
        shouldReportLog: decision.shouldReportLog,
        shouldReportIssue: decision.shouldReportIssue,
        logLevel,
        metricAttributes,
        metrics,
        anomalyPayload
    };
};

;

export { SAFE_ERROR_CODE_PATTERN, HOST_STALL_TIMEOUT_LAYERS, telemetry_utils_isRecord, nonNegativeInteger, nonNegativeFinite, sanitizeErrorCode, resolveLatencyProfile, extractTimeoutDetails, extractSemanticDiagnosticMessage, extractSemanticFailure, classifyErrorKind, classifyErrorFingerprint, classifyLatencyTier, classifyAnomaly, classifyToolInvocation };
