import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { base_RuntimeEnvironment } from '../../../../../../../../platform-interface/contract/base';
import { TOOL_INVOCATION_ANOMALY_LOG_ID } from '../tool-invocation-diagnostics/identity';
import { TOOL_INVOCATION_TOP_LEVEL_STRING_ATTRIBUTES } from '../tool-invocation-diagnostics/identity';
import { normalizeToolCapabilityId } from '../tool-invocation-diagnostics/identity';
import { normalizeToolInvocationId } from '../tool-invocation-diagnostics/identity';
import { TOOL_INVOCATION_TOP_LEVEL_NUMBER_ATTRIBUTES } from '../tool-invocation-diagnostics/identity';
import { resolveElectronCrashIdentity } from '../crash-diagnostics/identity';
import { resolveDesktopToolAnomalyIdentity } from '../tool-invocation-diagnostics/identity';





const stringifyAttribute = (value)=>{
    try {
        return JSON.stringify(value) ?? '[unserializable]';
    } catch  {
        return '[unserializable]';
    }
};
const toSentryLogAttribute = (value)=>{
    if (typeof value === 'boolean' || typeof value === 'number' || typeof value === 'string') {
        return value;
    }
    return stringifyAttribute(value);
};
const resolveSentryLogMethod = (level)=>{
    if (level === base_LogLevel.Error) {
        return 'error';
    }
    if (level === base_LogLevel.Warning) {
        return 'warn';
    }
    if (level === base_LogLevel.Info) {
        return 'info';
    }
    return 'debug';
};
const resolveSentryEnvironment = (environment)=>{
    if (environment === base_RuntimeEnvironment.Production) {
        return 'production';
    }
    return environment;
};
const toSentryLogAttributes = (entry)=>{
    const attributes = {
        app_version: entry.app_version,
        layer: entry.layer,
        level: entry.level,
        log_id: entry.id,
        platform: entry.platform,
        runtime_environment: entry.runtime_environment,
        time: entry.time
    };
    if (entry.device_id && !entry.anonymous) {
        attributes.device_id = entry.device_id;
    }
    if (entry.user_id && !entry.anonymous) {
        attributes.user_id = entry.user_id;
    }
    for (const [key, value] of Object.entries(entry.payload ?? {})){
        attributes[`payload.${key}`] = toSentryLogAttribute(value);
    }
    if (entry.sentryTimestamp !== undefined && (entry.id === 'desktop_funnel_started' || entry.id === 'desktop_funnel_finished')) {
        for (const [key, value] of Object.entries(entry.payload ?? {})){
            attributes[key] = toSentryLogAttribute(value);
        }
    }
    if (entry.id === 'desktop_update_attempt_started_v2' || entry.id === 'desktop_update_phase_completed_v2' || entry.id === 'desktop_update_failed_v2' || entry.id === 'desktop_update_download_retry_v2' || entry.id === 'desktop_update_download_failed_v2' || entry.id === 'desktop_update_presentation_changed_v2' || entry.id === 'desktop_update_action_clicked_v2' || entry.id === 'desktop_update_action_diagnostic_v2' || entry.id === 'desktop_update_diagnostic_v2' || entry.id === 'desktop_update_returned_to_source' || entry.id === 'desktop_update_native_diagnostic_v2' || entry.id === 'desktop_update_prompt_viewed_v2') {
        for (const key of [
            'attempt_id',
            'restart_id',
            'log_upload_id',
            'upgrade_funnel_id',
            'native_attempt_id',
            'stage',
            'action_result',
            'action_error_code',
            'operation_kind',
            'result',
            'report_kind',
            'phase',
            'reason_code'
        ]){
            const value = entry.payload?.[key];
            if (typeof value === 'string') {
                attributes[key] = value;
            }
        }
    }
    if (entry.id === TOOL_INVOCATION_ANOMALY_LOG_ID) {
        for (const key of TOOL_INVOCATION_TOP_LEVEL_STRING_ATTRIBUTES){
            const value = entry.payload?.[key];
            if (typeof value !== 'string') {
                continue;
            }
            if (key === 'capability_id') {
                attributes[key] = normalizeToolCapabilityId(value);
                continue;
            }
            if (key === 'invocation_id') {
                attributes[key] = normalizeToolInvocationId(value);
                continue;
            }
            if (value.length > 0 && value.length <= 64 && /^[A-Za-z0-9_.-]+$/.test(value)) {
                attributes[key] = value;
            }
        }
        for (const key of TOOL_INVOCATION_TOP_LEVEL_NUMBER_ATTRIBUTES){
            const value = entry.payload?.[key];
            if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
                attributes[key] = value;
            }
        }
    }
    return attributes;
};
const toSentryIssueEvent = (entry)=>{
    const fingerprint = [
        'logs',
        entry.platform,
        entry.layer,
        entry.id
    ];
    const tags = {
        log_id: entry.id,
        layer: entry.layer,
        platform: entry.platform,
        runtime_environment: entry.runtime_environment,
        app_version: entry.app_version
    };
    if (entry.id === 'desktop_update_returned_to_source') {
        for (const key of [
            'restart_id',
            'upgrade_funnel_id',
            'log_upload_id'
        ]){
            const value = entry.payload?.[key];
            if (typeof value === 'string') tags[key] = value;
        }
    }
    const crash = resolveElectronCrashIdentity(entry.id, entry.payload);
    if (crash !== undefined) {
        fingerprint.push('crash-v1', crash.processType, crash.service, crash.reason, crash.exitCodeHex);
        tags['crash.process_type'] = crash.processType;
        tags['crash.service'] = crash.service;
        tags['crash.reason'] = crash.reason;
        tags['crash.exit_code'] = crash.exitCode;
        tags['crash.exit_code_hex'] = crash.exitCodeHex;
        for (const key of [
            'crash_report_id',
            'crash_session_id'
        ]){
            const value = entry.payload?.[key];
            if (typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)) {
                tags[key] = value;
            }
        }
    }
    const toolAnomaly = resolveDesktopToolAnomalyIdentity(entry.id, entry.payload);
    if (toolAnomaly !== undefined) {
        fingerprint.push('desktop-tool-v1', toolAnomaly.capabilityId, toolAnomaly.anomalyCategory, toolAnomaly.detailKey);
        tags['tool.capability_id'] = toolAnomaly.capabilityId;
        tags['tool.parent'] = toolAnomaly.toolParent;
        tags['tool.anomaly_category'] = toolAnomaly.anomalyCategory;
        if (toolAnomaly.errorKind !== undefined) {
            tags['tool.error_kind'] = toolAnomaly.errorKind;
        }
        if (toolAnomaly.timeoutLayer !== undefined) {
            tags['tool.timeout_layer'] = toolAnomaly.timeoutLayer;
        }
        if (toolAnomaly.invocationId !== undefined) {
            tags['tool.invocation_id'] = toolAnomaly.invocationId;
        }
    }
    return {
        message: entry.id,
        level: entry.level === base_LogLevel.Log ? 'debug' : entry.level,
        timestamp: entry.time / 1000,
        fingerprint,
        tags,
        contexts: {
            logs: toSentryLogAttributes(entry)
        }
    };
};

;

export { stringifyAttribute, toSentryLogAttribute, resolveSentryLogMethod, resolveSentryEnvironment, toSentryLogAttributes, toSentryIssueEvent };
