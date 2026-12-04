import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { ownValue } from '../error-diagnostics/utils';
import { nativeErrorPrototypes } from '../error-diagnostics/utils';
import { safeErrorStack } from '../error-diagnostics/utils';
import { getNativeRpcMethodName } from '../../../../../../../../platform-interface/generated/bridge/node-adapter-peer/services/modules/cross-platform-rpc/modules/traffic-classifier/utils';
import * as external_node_util_ from 'node:util';
import * as external_node_os_namespaceObject from 'node:os';







const diagnostics_errorCodes = new Set([
    ...Object.values(base_InterfaceErrorCode),
    ...Array.from((0,external_node_util_.getSystemErrorMap)().values(), ([name])=>name),
    'ABORT_ERR',
    'ERR_IPC_CHANNEL_CLOSED',
    'ERR_STREAM_DESTROYED',
    'ERR_INVALID_ARG_TYPE',
    'ERR_INVALID_ARG_VALUE',
    'ERR_MODULE_NOT_FOUND',
    'MODULE_NOT_FOUND',
    'ERR_REQUIRE_ESM',
    'ERR_REQUIRE_ASYNC_MODULE',
    'ERR_INVALID_PACKAGE_CONFIG',
    'ERR_PACKAGE_PATH_NOT_EXPORTED',
    'ERR_UNKNOWN_FILE_EXTENSION',
    'ERR_DLOPEN_FAILED',
    'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
]);
const errorNames = new Set([
    'Error',
    'TypeError',
    'RangeError',
    'ReferenceError',
    'SyntaxError',
    'URIError',
    'EvalError',
    'AggregateError',
    'AbortError',
    'TimeoutError',
    'SystemError',
    'ContextedError'
]);
const startupPhases = new Set([
    'native_prepare',
    'shell_open',
    'account_configuration',
    'credential_storage',
    'native_environment',
    'data_reset_prepare',
    'data_reset_namespace',
    'data_reset_execute',
    'data_reset_remove',
    'preflight_resource',
    'protocol_capture',
    'protocol_register',
    'protocol_verify',
    'protocol_rollback',
    'protocol_journal_read',
    'protocol_journal_write',
    'protocol_journal_owner',
    'protocol_recovery',
    'remote_debugging_active_port',
    'remote_debugging_bridge_listen',
    'shell_account_windows',
    'shell_lifecycle',
    'shell_surfaces',
    'shell_recording_capsule',
    'shell_tray'
]);
const startupPathKeys = new Set([
    'documents',
    'desktop',
    'downloads',
    'home'
]);
const startupResourceKinds = new Set([
    'platform_host',
    'foreground_addon',
    'environment',
    'desktop_preload',
    'child_window_loading_page',
    'loading_page',
    'error_page',
    'capture_debug_page',
    'capture_debug_preload',
    'debug_page',
    'debug_preload',
    'deep_link_debug_page',
    'deep_link_debug_preload',
    'record_debug_page',
    'record_debug_preload',
    'log_upload_page',
    'log_upload_preload',
    'tool_permissions_page',
    'tool_permissions_preload',
    'meeting_reminder_page',
    'meeting_reminder_preload',
    'meeting_reminder_menu_page',
    'meeting_reminder_menu_preload',
    'icon',
    'tray_icon',
    'recording_capsule_page',
    'recording_capsule_preload',
    'window_chrome',
    'credential_key_store'
]);
const protocolPhases = new Set([
    'protocol_capture',
    'protocol_register',
    'protocol_verify',
    'protocol_rollback',
    'protocol_journal_read',
    'protocol_journal_write',
    'protocol_journal_owner',
    'protocol_recovery'
]);
const protocolOperations = new Set([
    'desktop_entry_read',
    'registry_query',
    'registry_export',
    'registry_import',
    'registry_add',
    'registry_delete',
    'xdg_mime_query',
    'xdg_mime_default',
    'update_desktop_database'
]);
const startupOperations = {
    native_prepare: [
        'resolve_host',
        'verify_host',
        'foreground_prepare',
        'environment_prepare'
    ],
    preflight_resource: [
        'stat',
        'validate_file'
    ],
    shell_open: [
        'menu_install',
        'lifecycle_install',
        'main_window_open'
    ]
};
const accountConfigurationFields = new Set([
    'authBaseUrl',
    'apiBaseUrl',
    'webOrigin',
    'audience',
    'webSessionMirrorOrigin',
    'oauthRedirectUri',
    'oauthClientId',
    'authCookieDomains',
    'clientPlatform'
]);
const accountValidationRules = new Set([
    'valid_url',
    'https',
    'origin',
    'loopback_origin',
    'registered_callback',
    'required',
    'valid_domain',
    'web_domain',
    'trusted_domain',
    'supported_platform'
]);
const stages = new Set([
    'configuration',
    'data_reset',
    'network_inspection',
    'features_prepare',
    'remote_debugging_prepare',
    'preflight',
    'protocol_recover',
    'desktop_integration',
    'protocol_prepare',
    'native_host_start',
    'adapter_create',
    'shell_attach',
    'shell_prepare',
    'shell_ready',
    'remote_debugging_start',
    'shell_launch',
    'adapter_launch',
    'meeting_reminders',
    'attribution',
    'web_access',
    'web_runtime',
    'shell_open',
    'launched'
]);
const diagnostics_signals = new Set([
    'SIGABRT',
    'SIGBUS',
    'SIGFPE',
    'SIGILL',
    'SIGINT',
    'SIGKILL',
    'SIGSEGV',
    'SIGTERM',
    'SIGTRAP'
]);
const ownErrorValue = (error, key)=>ownValue(error, key) ?? ownValue(ownValue(error, 'context'), key);
const finiteInteger = (value)=>typeof value === 'number' && Number.isSafeInteger(value);
/** Keep code locations only: no message, function names, local paths, URLs or source text. */ const startupErrorDiagnostic = (error)=>{
    const result = {};
    const visited = new Set();
    let current = error;
    const causes = [];
    for(let depth = 0; depth < 4 && current !== undefined && !visited.has(current); depth += 1){
        visited.add(current);
        const detail = {};
        const name = ownValue(current, 'name');
        const code = ownErrorValue(current, 'code');
        const prototypes = nativeErrorPrototypes(current);
        if (typeof name === 'string' && errorNames.has(name)) {
            detail.name = name;
        } else if (prototypes) {
            // Built-in names normally live on the prototype; never invoke an arbitrary name getter.
            try {
                for (const constructor of [
                    TypeError,
                    RangeError,
                    ReferenceError,
                    SyntaxError,
                    URIError,
                    EvalError,
                    AggregateError,
                    Error
                ]){
                    if (prototypes.includes(constructor.prototype)) {
                        detail.name = constructor.name;
                        break;
                    }
                }
            } catch  {
            // A thrown proxy may reject prototype inspection.
            }
        }
        if (typeof code === 'string' && diagnostics_errorCodes.has(code)) {
            detail.code = code;
        } else if (finiteInteger(code)) {
            detail.code = code;
        }
        for (const key of [
            'errno',
            'hresult',
            'HResult',
            'statusCode',
            'exitCode'
        ]){
            const value = ownErrorValue(current, key);
            if (finiteInteger(value)) {
                detail[key] = value;
            }
        }
        const signal = ownErrorValue(current, 'signal');
        if (typeof signal === 'string' && diagnostics_signals.has(signal)) {
            detail.signal = signal;
        }
        const killed = ownErrorValue(current, 'killed');
        if (typeof killed === 'boolean') {
            detail.killed = killed;
        }
        const phase = ownErrorValue(current, 'startupPhase');
        if (typeof phase === 'string' && startupPhases.has(phase)) {
            detail.phase = phase;
        }
        const pathKey = ownErrorValue(current, 'startupPathKey');
        if (phase === 'native_environment' && typeof pathKey === 'string' && startupPathKeys.has(pathKey)) {
            detail.path_key = pathKey;
        }
        const resourceKind = ownErrorValue(current, 'startupResourceKind');
        if ((phase === 'preflight_resource' || phase === 'native_prepare') && typeof resourceKind === 'string' && startupResourceKinds.has(resourceKind)) {
            detail.resource_kind = resourceKind;
        }
        const operation = ownErrorValue(current, 'startupOperation');
        if (typeof phase === 'string' && typeof operation === 'string' && (protocolPhases.has(phase) && protocolOperations.has(operation) || Object.hasOwn(startupOperations, phase) && startupOperations[phase]?.includes(operation))) {
            detail.operation = operation;
        }
        if (phase === 'preflight_resource' || phase === 'native_prepare') {
            const state = ownErrorValue(current, 'startupResourceState');
            const resourceOperation = ownErrorValue(current, 'startupResourceOperation');
            if (state === 'missing' || state === 'not_file' || state === 'unavailable') {
                detail.resource_state = state;
            }
            if (resourceOperation === 'stat' || resourceOperation === 'validate_file' || resourceOperation === 'read_access') {
                detail.resource_operation = resourceOperation;
            }
        }
        if (phase === 'account_configuration') {
            const field = ownErrorValue(current, 'startupConfigurationField');
            const rule = ownErrorValue(current, 'startupValidationRule');
            if (typeof field === 'string' && accountConfigurationFields.has(field)) {
                detail.configuration_field = field;
            }
            if (typeof rule === 'string' && accountValidationRules.has(rule)) {
                detail.validation_rule = rule;
            }
        }
        if (phase === 'credential_storage') {
            const enums = {
                Provider: [
                    'safe_storage',
                    'credential_key_store'
                ],
                Operation: [
                    'encryption_available',
                    'backend_select',
                    'encrypt',
                    'decrypt',
                    'key_available',
                    'key_read',
                    'key_write',
                    'key_validate'
                ],
                Outcome: [
                    'unavailable',
                    'unsafe_backend',
                    'threw',
                    'invalid_key'
                ],
                Backend: [
                    'gnome_libsecret',
                    'kwallet',
                    'kwallet5',
                    'kwallet6',
                    'basic_text',
                    'unknown',
                    'not_linux'
                ]
            };
            for (const [field, allowed] of Object.entries(enums)){
                const value = ownErrorValue(current, `startupStorage${field}`);
                if (typeof value === 'string' && allowed.includes(value)) {
                    // Sentry's password filter redacts the native backend name as a secret.
                    detail[`storage_${field.toLowerCase()}`] = field === 'Backend' && value === 'gnome_libsecret' ? 'gnome_keyring' : value;
                }
            }
            for (const [field, key] of [
                [
                    'EncryptionAvailable',
                    'encryption_available'
                ],
                [
                    'SessionBusPresent',
                    'session_bus_present'
                ],
                [
                    'RuntimeDirectoryPresent',
                    'runtime_directory_present'
                ],
                [
                    'DisplayPresent',
                    'display_present'
                ]
            ]){
                const value = ownErrorValue(current, `startupStorage${field}`);
                if (typeof value === 'boolean') {
                    detail[`storage_${key}`] = value;
                }
            }
        }
        if (phase === 'data_reset_prepare' || phase === 'data_reset_namespace' || phase === 'data_reset_execute' || phase === 'data_reset_remove') {
            const resetOperation = ownErrorValue(current, 'resetOperation');
            const resetPathKind = ownErrorValue(current, 'resetPathKind');
            if (typeof resetOperation === 'string' && [
                'validate_root',
                'read_directory',
                'remove_entry',
                'prepare_host',
                'resolve_namespace',
                'execute_reset'
            ].includes(resetOperation)) {
                detail.reset_operation = resetOperation;
            }
            if (typeof resetPathKind === 'string' && [
                'user_data',
                'session_data',
                'update_cache',
                'runtime_host',
                'platform_state'
            ].includes(resetPathKind)) {
                detail.reset_path_kind = resetPathKind;
            }
            const resetFailureKind = ownErrorValue(current, 'resetFailureKind');
            if (phase === 'data_reset_execute' && typeof resetFailureKind === 'string' && [
                'unsupported_installation',
                'preferences_sync_failed',
                'unsafe_application_state_root',
                'filesystem_permission_denied',
                'filesystem_failed',
                'unknown'
            ].includes(resetFailureKind)) {
                detail.reset_failure_kind = resetFailureKind;
            }
        }
        const timeoutMs = ownErrorValue(current, 'startupTimeoutMs');
        if (typeof phase === 'string' && protocolPhases.has(phase) && timeoutMs === 10000 || phase === 'remote_debugging_active_port' && timeoutMs === 5000) {
            detail.timeout_ms = timeoutMs;
        }
        const startupResult = ownErrorValue(current, 'startupResult');
        if (phase === 'remote_debugging_active_port' && (startupResult === 'missing' || startupResult === 'invalid') || phase === 'protocol_journal_read' && startupResult === 'invalid') {
            detail.result = startupResult;
        }
        const stack = safeErrorStack(current, prototypes);
        if (typeof stack === 'string') {
            const locations = [];
            for (const line of stack.slice(0, 16384).split('\n').slice(1, 21)){
                const location = /:(\d{1,9}):(\d{1,9})\)?$/u.exec(line);
                if (!location || !/^\s+at /u.test(line) || /\beval\b/u.test(line)) {
                    continue;
                }
                // Deliberately discard even application-relative paths and dynamic function names.
                const kind = /[/\\]app\.asar[/\\]/u.test(line) || /[/\\]dist[/\\]main\.js:/u.test(line) ? 'app' : /\bnode:/u.test(line) ? 'node' : undefined;
                if (kind) {
                    locations.push(`${kind}:${location[1]}:${location[2]}`);
                }
                if (locations.length === 8) {
                    break;
                }
            }
            if (locations.length > 0) {
                detail.locations = locations;
            }
        }
        if (depth === 0) {
            Object.assign(result, detail);
        } else if (Object.keys(detail).length > 0) {
            causes.push(detail);
        }
        current = ownValue(current, 'cause');
    }
    if (causes.length > 0) {
        result.causes = causes;
    }
    return result;
};
const numericVersion = (value)=>typeof value === 'string' ? /^\d+(?:\.\d+){1,3}/u.exec(value)?.[0] : undefined;
const webRuntimeChildErrorDetail = (value)=>{
    const result = {};
    const name = ownValue(value, 'name');
    const code = ownValue(value, 'code');
    const locations = ownValue(value, 'locations');
    if (typeof name === 'string' && errorNames.has(name)) {
        result.name = name;
    }
    if (typeof code === 'string' && diagnostics_errorCodes.has(code)) {
        result.code = code;
    }
    if (Array.isArray(locations) && !external_node_util_.types.isProxy(locations)) {
        const safeLocations = [];
        for(let index = 0; index < Math.min(locations.length, 8); index += 1){
            const location = ownValue(locations, String(index));
            if (typeof location === 'string' && /^(?:(?:host|next_start|node)|(?:next_chunk|next_root):[a-z0-9_-]{7}):\d{1,9}:\d{1,9}$/u.test(location)) {
                safeLocations.push(location);
            }
        }
        if (safeLocations.length > 0) {
            result.locations = safeLocations;
        }
    }
    return result;
};
const webRuntimeChildError = (value)=>{
    if (value === null || typeof value !== 'object' || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    const result = webRuntimeChildErrorDetail(value);
    const causes = ownValue(value, 'causes');
    if (Array.isArray(causes) && !external_node_util_.types.isProxy(causes)) {
        const safeCauses = [];
        for(let index = 0; index < Math.min(causes.length, 3); index += 1){
            const cause = webRuntimeChildErrorDetail(ownValue(causes, String(index)));
            if (Object.keys(cause).length > 0) {
                safeCauses.push(cause);
            }
        }
        if (safeCauses.length > 0) {
            result.causes = safeCauses;
        }
    }
    return result;
};
const webParentProcessSample = (value)=>{
    const status = ownValue(value, 'status');
    if (typeof status !== 'string' || ![
        'collected',
        'unavailable',
        'failed',
        'identity_changed'
    ].includes(status)) {
        return undefined;
    }
    const result = {
        status
    };
    const limits = {
        sampleCount: 240,
        sampleAgeMs: 60000,
        mainEventLoopLagMs: 60000,
        cpuPercent: 10000,
        cumulativeCpuMs: 86400000,
        workingSetMb: 1048576,
        peakWorkingSetMb: 1048576
    };
    for (const [key, maximum] of Object.entries(limits)){
        const numeric = ownValue(value, key);
        if (finiteInteger(numeric) && numeric >= 0 && numeric <= maximum) {
            result[key] = numeric;
        }
    }
    if (result.sampleCount === undefined || result.sampleAgeMs === undefined || result.mainEventLoopLagMs === undefined) {
        return undefined;
    }
    return result;
};
const webModuleLoad = (value)=>{
    const state = ownValue(value, 'state');
    const phase = ownValue(value, 'phase');
    if (typeof state !== 'string' || ![
        'pending',
        'returned',
        'threw',
        'limit_reached'
    ].includes(state) || typeof phase !== 'string' || ![
        'next_entry_load',
        'next_server_load',
        'next_start'
    ].includes(phase)) {
        return undefined;
    }
    const result = {
        state,
        phase
    };
    for (const [key, maximum] of [
        [
            'sequence',
            6144
        ],
        [
            'depth',
            64
        ],
        [
            'elapsedMs',
            60000
        ],
        [
            'observedAgeMs',
            60000
        ]
    ]){
        const number = ownValue(value, key);
        if (finiteInteger(number) && number >= 0 && number <= maximum) {
            result[key] = number;
        }
    }
    if (result.sequence === undefined || result.depth === undefined || result.elapsedMs === undefined) {
        return undefined;
    }
    for (const key of [
        'idHash',
        'parentHash'
    ]){
        const hash = ownValue(value, key);
        if (typeof hash === 'string' && /^[a-f0-9]{7}$/u.test(hash)) {
            result[key] = hash;
        }
    }
    return result;
};
const webHealthConsole = (value)=>{
    const result = {};
    const callCount = ownValue(value, 'callCount');
    const argumentCount = ownValue(value, 'argumentCount');
    const inspectedCount = ownValue(value, 'inspectedCount');
    const argumentTypes = ownValue(value, 'argumentTypes');
    const projection = ownValue(value, 'projection');
    if (!finiteInteger(callCount) || callCount < 0 || callCount > 1024 || !finiteInteger(argumentCount) || argumentCount < 0 || argumentCount > 1024 || !finiteInteger(inspectedCount) || inspectedCount < 0 || inspectedCount > 32 || inspectedCount > argumentCount || !Array.isArray(argumentTypes) || external_node_util_.types.isProxy(argumentTypes) || argumentTypes.length !== inspectedCount || typeof projection !== 'string' || ![
        'none',
        'native',
        'formatted',
        'rejected',
        'inspection_failed'
    ].includes(projection)) {
        return undefined;
    }
    const allowedTypes = [
        'null',
        'undefined',
        'string',
        'number',
        'boolean',
        'bigint',
        'symbol',
        'function',
        'object',
        'proxy',
        'native_error',
        'accessor'
    ];
    const safeTypes = [];
    for(let index = 0; index < argumentTypes.length; index += 1){
        const type = ownValue(argumentTypes, String(index));
        if (typeof type !== 'string' || !allowedTypes.includes(type)) {
            return undefined;
        }
        safeTypes.push(type);
    }
    for (const key of [
        'afterHeaders',
        'afterFinish',
        'afterListenerSettled'
    ]){
        const flag = ownValue(value, key);
        if (typeof flag !== 'boolean') {
            return undefined;
        }
        result[key] = flag;
    }
    Object.assign(result, {
        callCount,
        argumentCount,
        inspectedCount,
        argumentTypes: safeTypes,
        projection
    });
    for (const key of [
        'nativeErrorIndex',
        'formattedErrorIndex'
    ]){
        const index = ownValue(value, key);
        if (finiteInteger(index) && index >= 0 && index < inspectedCount) {
            result[key] = index;
        }
    }
    const depth = ownValue(value, 'wrappedErrorDepth');
    if (result.nativeErrorIndex !== undefined && finiteInteger(depth) && depth >= 0 && depth <= 2) {
        result.wrappedErrorDepth = depth;
    }
    const locations = webRuntimeChildErrorDetail({
        locations: ownValue(value, 'callsiteLocations')
    }).locations;
    if (locations !== undefined) {
        result.callsiteLocations = locations;
    }
    if (result.afterListenerSettled === true) {
        const detached = webRuntimeChildErrorDetail(ownValue(value, 'detachedError'));
        if (Object.keys(detached).length > 0) {
            result.detachedError = detached;
        }
    }
    return result;
};
const webHealthTimings = (value)=>{
    const elapsedMs = ownValue(value, 'elapsedMs');
    if (!finiteInteger(elapsedMs) || elapsedMs < 0 || elapsedMs > 60000) {
        return undefined;
    }
    const result = {
        elapsedMs
    };
    for (const key of [
        'headersMs',
        'finishedMs',
        'listenerSettledMs',
        'lastConsoleMs',
        'requestErrorMs'
    ]){
        const number = ownValue(value, key);
        if (finiteInteger(number) && number >= 0 && number <= elapsedMs) {
            result[key] = number;
        }
    }
    return result;
};
const webResourceDiagnostic = (value)=>{
    const result = {};
    const required = {
        role: [
            'manifest',
            'runtime_server',
            'runtime_host',
            'required_server_files'
        ],
        operation: [
            'stat',
            'read',
            'json_parse',
            'validate'
        ],
        outcome: [
            'started',
            'completed',
            'failed'
        ]
    };
    for (const [key, allowed] of Object.entries(required)){
        const field = ownValue(value, key);
        if (typeof field !== 'string' || !allowed.includes(field)) {
            return undefined;
        }
        result[key] = field;
    }
    for (const [key, allowed] of Object.entries({
        hashScope: [
            'complete',
            'prefix_1mib'
        ],
        parseCategory: [
            'unexpected_end',
            'syntax_error',
            'other_error'
        ],
        mismatch: [
            'root_shape',
            'schema_version',
            'default_environment',
            'runtime_missing',
            'runtime_environment',
            'archive_name',
            'deep_link_scheme',
            'build_id',
            'next_config',
            'not_file'
        ]
    })){
        const field = ownValue(value, key);
        if (typeof field === 'string' && allowed.includes(field)) {
            result[key] = field;
        }
    }
    for (const key of [
        'byteLength',
        'parsePosition'
    ]){
        const number = ownValue(value, key);
        if (finiteInteger(number) && number >= 0 && number <= 1073741824) {
            result[key] = number;
        }
    }
    const code = ownValue(value, 'errorCode');
    const hash = ownValue(value, 'sha256');
    const bom = ownValue(value, 'utf8Bom');
    if (typeof code === 'string' && diagnostics_errorCodes.has(code)) {
        result.errorCode = code;
    }
    if (result.hashScope !== undefined && typeof hash === 'string' && /^[a-f0-9]{64}$/u.test(hash)) {
        result.sha256 = hash;
    }
    if (typeof bom === 'boolean') {
        result.utf8Bom = bom;
    }
    return result;
};
// Fixed fields only: never serialize a child object, endpoint, environment or raw output.
const webRuntimeDiagnostic = (snapshot, supplemental = false)=>{
    const payload = {};
    const enums = {
        stage: [
            'not_started',
            'resources',
            'ipc_endpoint',
            'fork',
            'listening',
            'health_response',
            'process_proof',
            'health_body',
            'build_identity',
            'surface_protocol',
            'ready'
        ],
        transport: [
            'named_pipe',
            'unix_socket'
        ],
        processState: [
            'not_started',
            'forked',
            'spawned',
            'exited'
        ],
        healthDiagnosticCollection: [
            'collected',
            'empty',
            'timed_out',
            'failed'
        ],
        childPhase: [
            'launch_received',
            'configuration_read',
            'self_fetch_init',
            'next_load',
            'next_entry_load',
            'next_server_load',
            'next_start',
            'endpoint_bind',
            'endpoint_bound',
            'listening_proof_sent',
            'next_ready'
        ],
        resource: [
            'manifest',
            'runtime_server',
            'runtime_host'
        ],
        failureReason: [
            'listening_timeout',
            'listening_exit',
            'launch_message_failed',
            'health_timeout',
            'health_request_failed',
            'health_http_error',
            'process_proof_mismatch',
            'health_body_failed',
            'environment_mismatch',
            'build_environment_mismatch',
            'build_id_mismatch',
            'deep_link_scheme_mismatch',
            'surface_protocol_conflict',
            'manifest_mismatch',
            'manifest_runtime_invalid'
        ],
        firstFailure: [
            'launch_error',
            'utility_process_error',
            'unexpected_exit',
            'uncaught_exception'
        ]
    };
    for (const [key, allowed] of Object.entries(enums)){
        const value = ownValue(snapshot, key);
        if (typeof value === 'string' && allowed.includes(value)) {
            payload[key] = value;
        }
    }
    const parentSample = webParentProcessSample(ownValue(snapshot, 'parentProcessSample'));
    if (parentSample) {
        payload.parentProcessSample = parentSample;
    }
    const moduleLoad = webModuleLoad(ownValue(snapshot, 'moduleLoad'));
    if (moduleLoad) {
        payload.moduleLoad = moduleLoad;
    }
    const resource = webResourceDiagnostic(ownValue(snapshot, 'resourceDiagnostic'));
    if (resource) {
        payload.resourceDiagnostic = resource;
    }
    if (supplemental) {
        if (ownValue(snapshot, 'healthDiagnosticPushReceived') === true) {
            payload.healthDiagnosticPushReceived = true;
        }
        const latePhase = ownValue(snapshot, 'postFailureChildPhase');
        const phase = ownValue(latePhase, 'phase');
        const elapsed = ownValue(latePhase, 'observedAfterFailureMs');
        if (typeof phase === 'string' && enums.childPhase.includes(phase) && finiteInteger(elapsed) && elapsed >= 0 && elapsed <= 60000) {
            payload.postFailureChildPhase = {
                phase,
                observedAfterFailureMs: elapsed
            };
        }
        const observation = ownValue(snapshot, 'healthObservation');
        const flags = {};
        const keys = [
            'requestReceived',
            'responseHeaders',
            'responseFinished',
            'listenerSettled',
            'requestErrorObserved',
            'consoleErrorObserved',
            'nativeErrorObserved',
            'errorProjectionRejected',
            'errorAccepted',
            'timedOut'
        ];
        for (const key of keys){
            const value = ownValue(observation, key);
            if (typeof value === 'boolean') {
                flags[key] = value;
            }
        }
        if (Object.keys(flags).length === keys.length) {
            const status = ownValue(observation, 'responseStatus');
            if (finiteInteger(status) && status >= 100 && status <= 599) {
                flags.responseStatus = status;
            }
            const consoleObservation = webHealthConsole(ownValue(observation, 'console'));
            const timings = webHealthTimings(ownValue(observation, 'timings'));
            const outside = ownValue(observation, 'consoleOutsideContextCount');
            if (consoleObservation) {
                flags.console = consoleObservation;
            }
            if (timings) {
                flags.timings = timings;
            }
            if (finiteInteger(outside) && outside >= 0 && outside <= 1024) {
                flags.consoleOutsideContextCount = outside;
            }
            payload.healthObservation = flags;
        }
        const collection = ownValue(snapshot, 'startupDiagnosticCollection');
        if (collection === 'collected' || collection === 'timed_out' || collection === 'failed') {
            payload.startupDiagnosticCollection = collection;
        }
        const diagnostic = ownValue(snapshot, 'startupDiagnostic');
        const uptime = ownValue(diagnostic, 'uptimeMs');
        const observed = ownValue(diagnostic, 'childErrorObserved');
        if (finiteInteger(uptime) && uptime >= 0 && uptime <= 60000 && typeof observed === 'boolean') {
            const result = {
                uptimeMs: uptime,
                childErrorObserved: observed
            };
            const phase = ownValue(diagnostic, 'childPhase');
            if (typeof phase === 'string' && enums.childPhase.includes(phase)) {
                result.childPhase = phase;
            }
            for (const key of [
                'rssMb',
                'heapUsedMb'
            ]){
                const value = ownValue(diagnostic, key);
                if (finiteInteger(value) && value >= 0 && value <= 1048576) {
                    result[key] = value;
                }
            }
            payload.startupDiagnostic = result;
        }
    }
    const elapsed = ownValue(snapshot, 'stageElapsedMs');
    const childElapsed = ownValue(snapshot, 'childPhaseElapsedMs');
    const status = ownValue(snapshot, 'httpStatus');
    const exitCode = ownValue(snapshot, 'exitCode');
    if (finiteInteger(elapsed) && Number.isSafeInteger(elapsed) && elapsed >= 0) {
        payload.stageElapsedMs = elapsed;
    }
    if (finiteInteger(childElapsed) && childElapsed >= 0 && payload.childPhase !== undefined) {
        payload.childPhaseElapsedMs = childElapsed;
    }
    const childError = webRuntimeChildError(ownValue(snapshot, 'childError'));
    if (childError) {
        payload.childError = childError;
    }
    const launchError = webRuntimeChildError(ownValue(snapshot, 'launchError'));
    if (launchError && Object.keys(launchError).length > 0) {
        payload.launchError = launchError;
    }
    const buildIdentity = ownValue(snapshot, 'buildIdentity');
    const actualState = ownValue(buildIdentity, 'actualState');
    if (actualState === 'string' || actualState === 'missing' || actualState === 'invalid') {
        const identity = {
            actualState
        };
        for (const key of [
            'expectedDigest',
            'actualDigest'
        ]){
            const digest = ownValue(buildIdentity, key);
            if (typeof digest === 'string' && digest.length === 64 && /^[0-9a-f]{64}$/u.test(digest)) {
                identity[key] = digest;
            }
        }
        payload.buildIdentity = identity;
    }
    const healthError = ownValue(snapshot, 'healthError');
    const source = ownValue(healthError, 'source');
    const healthErrorDetail = webRuntimeChildError(ownValue(healthError, 'error'));
    if ((source === 'next_request_error' || source === 'request_listener_error' || source === 'observed_console_error' || source === 'observed_formatted_console_error') && healthErrorDetail && Object.keys(healthErrorDetail).length > 0) {
        payload.healthError = {
            source,
            error: healthErrorDetail
        };
    }
    if (finiteInteger(status) && status >= 100 && status <= 599) {
        payload.httpStatus = status;
    }
    if (finiteInteger(exitCode) && exitCode >= -2147483648 && exitCode <= 4294967295) {
        payload.exitCode = exitCode;
        payload.exitCodeHex = `0x${(exitCode >>> 0).toString(16).padStart(8, '0')}`;
    }
    for (const key of [
        'terminationRequested',
        'exitAfterTerminationRequested',
        'listeningProofRejected'
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'boolean') {
            payload[key] = value;
        }
    }
    return payload;
};
/** A bounded, non-recursive projection shared by the Host and optional monitor evidence. */ const nativeSpawnProbeDiagnostic = (snapshot)=>{
    const payload = {};
    const enums = {
        nativeHostSpawnProbeBinaryRole: [
            'platform_host',
            'crash_monitor',
            'other'
        ],
        nativeHostSpawnProbeState: [
            'pending',
            'completed',
            'timed_out'
        ],
        nativeHostSpawnProbeFileState: [
            'regular',
            'missing',
            'directory',
            'symlink',
            'other',
            'unavailable'
        ],
        nativeHostSpawnProbeBinaryFormat: [
            'pe',
            'unverified',
            'not_pe'
        ],
        nativeHostSpawnProbeArchitecture: [
            'x64',
            'arm64',
            'other'
        ],
        nativeHostSpawnProbeZoneState: [
            'present',
            'absent',
            'unavailable'
        ],
        nativeHostSpawnProbeHashState: [
            'completed',
            'oversize',
            'changed'
        ]
    };
    for (const [key, allowed] of Object.entries(enums)){
        const value = ownValue(snapshot, key);
        if (typeof value === 'string' && allowed.includes(value)) {
            payload[key.replace(/[A-Z]/gu, (letter)=>`_${letter.toLowerCase()}`)] = value;
        }
    }
    const bytes = ownValue(snapshot, 'nativeHostSpawnProbeBytes');
    const zoneId = ownValue(snapshot, 'nativeHostSpawnProbeZoneId');
    const errorCode = ownValue(snapshot, 'nativeHostSpawnProbeErrorCode');
    const digest = ownValue(snapshot, 'nativeHostSpawnProbeSha256');
    if (finiteInteger(bytes) && bytes >= 0 && bytes <= 1024 * 1024 * 1024) {
        payload.native_host_spawn_probe_bytes = bytes;
    }
    if (finiteInteger(zoneId) && zoneId >= 0 && zoneId <= 4 && payload.native_host_spawn_probe_zone_state === 'present') {
        payload.native_host_spawn_probe_zone_id = zoneId;
    }
    if (typeof errorCode === 'string' && diagnostics_errorCodes.has(errorCode)) {
        payload.native_host_spawn_probe_error_code = errorCode;
    }
    if (payload.native_host_spawn_probe_hash_state === 'completed' && typeof digest === 'string' && digest.length === 64 && /^[0-9a-f]{64}$/u.test(digest)) {
        payload.native_host_spawn_probe_sha256 = digest;
    }
    for (const key of [
        'nativeHostSpawnProbeReadable',
        'nativeHostSpawnProbeCertificateTablePresent'
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'boolean') {
            payload[key.replace(/[A-Z]/gu, (letter)=>`_${letter.toLowerCase()}`)] = value;
        }
    }
    return payload;
};
const nativeHostDiagnostic = (snapshot)=>{
    const payload = {};
    const enums = {
        nativeHostFailureSource: [
            'spawn_throw',
            'process_error',
            'process_exit',
            'stdout_error',
            'stdin_error',
            'stdout_close',
            'stdin_close'
        ],
        nativeHostFirstCloseSource: [
            'stdout',
            'stdin'
        ],
        nativeHostFirstCloseKind: [
            'end',
            'close',
            'rpc'
        ],
        nativeHostExitObservationSource: [
            'event',
            'process_state'
        ],
        nativeHostObservedFatalMarker: [
            'clr_failfast_debug_string',
            'managed_fatal_catch'
        ],
        nativeHostManagedExitReason: [
            'stdin_eof',
            'cancelled'
        ],
        nativeHostStartupStdoutCaptureOutcome: [
            'unavailable',
            'timed_out',
            'host_exited',
            'monitor_reported'
        ],
        nativeHostMiniDumpCaptureReason: [
            'clr_fatal',
            'second_chance_exception',
            'clr_failfast_debug_string',
            'clr_fatal_exit',
            'managed_fatal_catch',
            'startup_stdout_closed',
            'startup_nonzero_exit'
        ],
        nativeHostSpawnState: [
            'not_started',
            'starting',
            'spawned',
            'failed'
        ],
        nativeHostConnectionState: [
            'not_started',
            'listening',
            'closed'
        ],
        nativeHostFailureKind: [
            'none',
            'spawn_error',
            'process_error',
            'process_exit',
            'transport_error',
            'transport_closed'
        ],
        nativeHostLastRequestOperation: [
            'platform_initialize',
            'system_get_info',
            'device_get_info'
        ],
        nativeHostManagedStartupPhase: [
            'entry',
            'configuration_loaded',
            'services_built',
            'rpc_running'
        ],
        nativeHostHandshakeState: [
            'not_started',
            'request_attempted',
            'request_written',
            'response_received',
            'response_error'
        ],
        nativeHostManagedProcessArchitecture: [
            'x64',
            'arm64',
            'x86',
            'arm',
            'unknown'
        ],
        nativeHostHandshakeFailureReason: [
            'descriptor_kind',
            'contract_version',
            'module_set',
            'module_version',
            'module_availability'
        ],
        nativeHostManagedFailureKind: [
            'argument',
            'invalid_operation',
            'io',
            'unauthorized',
            'out_of_memory',
            'type_load',
            'file_load',
            'bad_image',
            'other'
        ]
    };
    const names = {
        nativeHostFailureSource: 'native_host_failure_source',
        nativeHostFirstCloseSource: 'native_host_first_close_source',
        nativeHostFirstCloseKind: 'native_host_first_close_kind',
        nativeHostExitObservationSource: 'native_host_exit_observation_source',
        nativeHostObservedFatalMarker: 'native_host_observed_fatal_marker',
        nativeHostManagedExitReason: 'native_host_managed_exit_reason',
        nativeHostMiniDumpCaptureReason: 'native_host_mini_dump_capture_reason',
        nativeHostStartupStdoutCaptureOutcome: 'native_host_startup_stdout_capture_outcome',
        nativeHostSpawnState: 'native_host_spawn_state',
        nativeHostConnectionState: 'native_host_connection_state',
        nativeHostFailureKind: 'native_host_failure_kind',
        nativeHostLastRequestOperation: 'native_host_last_request_operation',
        nativeHostManagedStartupPhase: 'native_host_managed_startup_phase',
        nativeHostHandshakeState: 'native_host_handshake_state',
        nativeHostHandshakeFailureReason: 'native_host_handshake_failure_reason',
        nativeHostManagedProcessArchitecture: 'native_host_managed_process_architecture',
        nativeHostManagedFailureKind: 'native_host_managed_failure_kind'
    };
    for (const [key, allowed] of Object.entries(enums)){
        const value = ownValue(snapshot, key);
        if (typeof value === 'string' && allowed.includes(value)) {
            payload[names[key]] = value;
        }
    }
    if (ownValue(snapshot, 'nativeHostExitCodeOwner') === 'crash_monitor') {
        payload.native_host_exit_code_owner = 'crash_monitor';
        const observedExitCode = ownValue(snapshot, 'nativeHostObservedExitCode');
        const observedExitSource = ownValue(snapshot, 'nativeHostObservedExitSource');
        if ((observedExitSource === 'debug_event' || observedExitSource === 'process_handle') && finiteInteger(observedExitCode) && observedExitCode >= 0 && observedExitCode <= 0xffffffff) {
            payload.native_host_observed_exit_code = observedExitCode;
            payload.native_host_observed_exit_source = observedExitSource;
        }
    }
    const errorCode = ownValue(snapshot, 'nativeHostErrorCode');
    const exitCode = ownValue(snapshot, 'nativeHostExitCode');
    const signal = ownValue(snapshot, 'nativeHostExitSignal');
    for (const [key, maximum] of [
        [
            'nativeHostObservedExceptionCode',
            0xffffffff
        ],
        [
            'nativeHostRpcOutputFailureHResult',
            0xffffffff
        ],
        [
            'nativeHostFailureElapsedMs',
            86400000
        ],
        [
            'nativeHostFirstCloseElapsedMs',
            86400000
        ],
        [
            'nativeHostExitElapsedMs',
            86400000
        ],
        [
            'nativeHostTerminationElapsedMs',
            86400000
        ],
        [
            'nativeHostFailureSequence',
            255
        ],
        [
            'nativeHostFirstCloseSequence',
            255
        ],
        [
            'nativeHostExitSequence',
            255
        ],
        [
            'nativeHostTerminationSequence',
            255
        ],
        [
            'nativeHostPendingRequestCountAtFailure',
            64
        ]
    ]){
        const number = ownValue(snapshot, key);
        if (finiteInteger(number) && number >= 0 && number <= maximum) {
            payload[key.replace(/[A-Z]/gu, (letter)=>`_${letter.toLowerCase()}`)] = number;
        }
    }
    for (const [key, name] of [
        [
            'nativeHostManagedExitAfterTermination',
            'native_host_managed_exit_after_termination'
        ],
        [
            'nativeHostRpcOutputFailureAfterTermination',
            'native_host_rpc_output_failure_after_termination'
        ]
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'boolean') {
            payload[name] = value;
        }
    }
    const pending = ownValue(snapshot, 'nativeHostPendingRequestMethodsAtFailure');
    if (Array.isArray(pending) && !external_node_util_.types.isProxy(pending)) {
        const methods = [];
        for(let index = 0; index < Math.min(pending.length, 64); index += 1){
            const name = getNativeRpcMethodName(ownValue(pending, String(index)));
            if (name !== undefined && !methods.includes(name)) {
                methods.push(name);
            }
        }
        payload.native_host_pending_request_methods_at_failure = methods;
    }
    if (typeof errorCode === 'string' && diagnostics_errorCodes.has(errorCode)) {
        payload.native_host_error_code = errorCode;
    }
    if (finiteInteger(exitCode) && exitCode >= -2147483648 && exitCode <= 4294967295) {
        payload.native_host_exit_code = exitCode;
        payload.native_host_exit_code_hex = `0x${(exitCode >>> 0).toString(16).padStart(8, '0')}`;
    }
    if (typeof signal === 'string' && diagnostics_signals.has(signal)) {
        payload.native_host_exit_signal = signal;
    }
    for (const [key, name] of [
        [
            'nativeHostTerminationRequested',
            'native_host_termination_requested'
        ],
        [
            'nativeHostExitAfterTerminationRequested',
            'native_host_exit_after_termination_requested'
        ],
        [
            'nativeHostManagedFailureAfterTermination',
            'native_host_managed_failure_after_termination'
        ],
        [
            'nativeHostStdoutObserved',
            'native_host_stdout_observed'
        ],
        [
            'nativeHostStderrObserved',
            'native_host_stderr_observed'
        ],
        [
            'nativeHostFirstCloseAfterTerminationRequested',
            'native_host_first_close_after_termination_requested'
        ]
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'boolean') {
            payload[name] = value;
        }
    }
    for (const [key, name] of [
        [
            'nativeHostResponseContractVersion',
            'native_host_response_contract_version'
        ],
        [
            'nativeHostManagedRuntimeVersion',
            'native_host_managed_runtime_version'
        ],
        [
            'nativeHostContractVersion',
            'native_host_contract_version'
        ]
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}(?:\.\d{1,4})?$/u.exec(value)?.[0] === value) {
            payload[name] = value;
        }
    }
    const handshakeErrorCode = ownValue(snapshot, 'nativeHostHandshakeErrorCode');
    if (finiteInteger(handshakeErrorCode) && [
        -32700,
        -32600,
        -32601,
        -32602,
        -32603,
        -32000
    ].includes(handshakeErrorCode)) {
        payload.native_host_handshake_error_code = handshakeErrorCode;
    }
    const managedHResult = ownValue(snapshot, 'nativeHostManagedFailureHResult');
    if (finiteInteger(managedHResult) && managedHResult >= -2147483648 && managedHResult <= 2147483647) {
        payload.native_host_managed_failure_hresult = managedHResult;
        payload.native_host_managed_failure_hresult_hex = `0x${(managedHResult >>> 0).toString(16).padStart(8, '0')}`;
    }
    const stderrFailureKind = ownValue(snapshot, 'nativeHostStderrFailureKind');
    const stderrFailureHResult = ownValue(snapshot, 'nativeHostStderrFailureHResult');
    if (stderrFailureKind === 'clr_execution_engine' && stderrFailureHResult === (0x80131506 | 0) || stderrFailureKind === 'clr_initialization' && finiteInteger(stderrFailureHResult) && stderrFailureHResult >= -2147483648 && stderrFailureHResult < 0) {
        payload.native_host_stderr_failure_kind = stderrFailureKind;
        payload.native_host_stderr_failure_hresult = stderrFailureHResult;
        payload.native_host_stderr_failure_hresult_hex = `0x${(stderrFailureHResult >>> 0).toString(16).padStart(8, '0')}`;
    }
    Object.assign(payload, nativeSpawnProbeDiagnostic(snapshot));
    const spawnSyscall = ownValue(snapshot, 'nativeHostSpawnSyscall');
    const spawnErrno = ownValue(snapshot, 'nativeHostSpawnErrno');
    if (spawnSyscall === 'spawn') {
        payload.native_host_spawn_syscall = spawnSyscall;
    }
    if (finiteInteger(spawnErrno) && spawnErrno >= -2147483648 && spawnErrno <= 2147483647) {
        payload.native_host_spawn_errno = spawnErrno;
    }
    const monitorFallback = ownValue(snapshot, 'nativeHostMonitorSpawnFallback');
    const monitorFallbackCode = ownValue(monitorFallback, 'code');
    const monitorFallbackErrno = ownValue(monitorFallback, 'errno');
    const monitorProbe = ownValue(monitorFallback, 'probe');
    if (typeof monitorFallbackCode === 'string' && /^[A-Z][A-Z0-9_]{1,31}$/u.test(monitorFallbackCode) && finiteInteger(monitorFallbackErrno) && monitorFallbackErrno >= -2147483648 && monitorFallbackErrno <= 2147483647 && ownValue(monitorFallback, 'syscall') === 'spawn' && monitorProbe !== null && typeof monitorProbe === 'object' && !external_node_util_.types.isProxy(monitorProbe) && !Array.isArray(monitorProbe)) {
        payload.native_host_monitor_spawn_fallback = {
            code: monitorFallbackCode,
            errno: monitorFallbackErrno,
            syscall: 'spawn',
            probe: nativeSpawnProbeDiagnostic(monitorProbe)
        };
    }
    const linuxEnums = {
        nativeHostLinuxToolFailureStage: [
            'definitions_parse',
            'input_schema',
            'output_schema',
            'root_missing',
            'root_relative',
            'root_filesystem'
        ],
        nativeHostLinuxToolFailureCode: [
            'internal',
            'invalid_argument',
            'other'
        ],
        nativeHostLinuxToolFailureRoot: [
            'desktop',
            'documents',
            'downloads'
        ],
        nativeHostLinuxStartupPhase: [
            'entry',
            'runtime_ready',
            'configuration_loaded',
            'tools_ready',
            'handlers_registered',
            'rpc_running'
        ],
        nativeHostLinuxFailurePhase: [
            'runtime_setup',
            'configuration_load',
            'tools_initialize',
            'remote_subscription',
            'handler_registration',
            'transport_run'
        ],
        nativeHostLinuxPostTerminationStartupPhase: [
            'entry',
            'runtime_ready',
            'configuration_loaded',
            'tools_ready',
            'handlers_registered',
            'rpc_running'
        ],
        nativeHostLinuxPostTerminationFailurePhase: [
            'runtime_setup',
            'configuration_load',
            'tools_initialize',
            'remote_subscription',
            'handler_registration',
            'transport_run'
        ],
        nativeHostLinuxLoaderFailureKind: [
            'missing_shared_library',
            'glibc_version',
            'glibcxx_version',
            'symbol_lookup',
            'wrong_elf_class'
        ],
        nativeHostLinuxLoaderLibrary: [
            'libc',
            'libstdcxx',
            'libgcc_s',
            'libpulse',
            'libasound',
            'other'
        ],
        nativeHostLinuxElfInspection: [
            'not_started',
            'pending',
            'collected',
            'invalid',
            'unreadable',
            'timed_out',
            'budget_exhausted'
        ],
        nativeHostLinuxElfClass: [
            'elf32',
            'elf64',
            'not_elf'
        ],
        nativeHostLinuxElfMachine: [
            'x64',
            'arm64',
            'x86',
            'arm',
            'other'
        ],
        nativeHostLinuxElfInterpreter: [
            'glibc',
            'musl',
            'other',
            'none'
        ],
        nativeHostLinuxLibcKind: [
            'glibc',
            'unknown'
        ]
    };
    for (const [key, allowed] of Object.entries(linuxEnums)){
        const value = ownValue(snapshot, key);
        if (typeof value === 'string' && allowed.includes(value)) {
            payload[key.replace(/[A-Z]/gu, (letter)=>`_${letter.toLowerCase()}`)] = value;
        }
    }
    for (const key of [
        'nativeHostLinuxRequiredGlibcVersion',
        'nativeHostLinuxLibcVersion'
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'string' && /^\d{1,4}(?:\.\d{1,4}){1,2}$/u.test(value)) {
            payload[key.replace(/[A-Z]/gu, (letter)=>`_${letter.toLowerCase()}`)] = value;
        }
    }
    const toolFailureIndex = ownValue(snapshot, 'nativeHostLinuxToolFailureIndex');
    if (finiteInteger(toolFailureIndex) && toolFailureIndex >= 0 && toolFailureIndex <= 255) {
        payload.native_host_linux_tool_failure_index = toolFailureIndex;
    }
    for (const key of [
        'nativeHostLinuxToolFailureAfterTerminationRequested',
        'nativeHostLinuxLoaderAfterTerminationRequested',
        'nativeHostLinuxPostTerminationStderrObserved'
    ]){
        const value = ownValue(snapshot, key);
        if (typeof value === 'boolean') {
            payload[key.replace(/[A-Z]/gu, (letter)=>`_${letter.toLowerCase()}`)] = value;
        }
    }
    const libraries = ownValue(snapshot, 'nativeHostLinuxNeededLibraries');
    if (Array.isArray(libraries) && !external_node_util_.types.isProxy(libraries)) {
        const allowed = [
            'libc',
            'libgcc_s',
            'libm',
            'libpthread',
            'libdl',
            'librt',
            'libstdcxx',
            'libpulse',
            'libasound',
            'libdbus',
            'libx11',
            'libxcb',
            'other'
        ];
        const safe = [];
        for(let index = 0; index < Math.min(libraries.length, 13); index += 1){
            const value = ownValue(libraries, String(index));
            if (typeof value === 'string' && allowed.includes(value) && !safe.includes(value)) {
                safe.push(value);
            }
        }
        payload.native_host_linux_needed_libraries = safe;
    }
    for (const [field, name, maximumBytes] of [
        [
            'Full',
            'full',
            500 * 1024 * 1024
        ],
        [
            'Mini',
            'mini',
            32 * 1024 * 1024
        ]
    ]){
        const status = ownValue(snapshot, `nativeHost${field}DumpStatus`);
        if (typeof status !== 'string' || ![
            'completed',
            'failed',
            'timeout',
            'oversize',
            'budget_exhausted'
        ].includes(status)) {
            continue;
        }
        payload[`native_host_${name}_dump_status`] = status;
        const duration = ownValue(snapshot, `nativeHost${field}DumpDurationMs`);
        const bytes = ownValue(snapshot, `nativeHost${field}DumpBytes`);
        if (finiteInteger(duration) && duration >= 0 && duration <= 30000) {
            payload[`native_host_${name}_dump_duration_ms`] = duration;
        }
        if (finiteInteger(bytes) && bytes >= 0 && bytes <= maximumBytes) {
            payload[`native_host_${name}_dump_bytes`] = bytes;
        }
        const failureStage = ownValue(snapshot, `nativeHost${field}DumpFailureStage`);
        const win32ErrorCode = ownValue(snapshot, `nativeHost${field}DumpWin32ErrorCode`);
        const workerExitCode = ownValue(snapshot, `nativeHost${field}DumpWorkerExitCode`);
        if (status !== 'completed' && typeof failureStage === 'string' && [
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
        ].includes(failureStage)) {
            payload[`native_host_${name}_dump_failure_stage`] = failureStage;
            if (finiteInteger(win32ErrorCode) && win32ErrorCode > 0 && win32ErrorCode <= 0xffffffff) {
                payload[`native_host_${name}_dump_win32_error_code`] = win32ErrorCode;
            } else if (status === 'failed' && failureStage === 'worker_exit' && finiteInteger(workerExitCode) && workerExitCode > 0 && workerExitCode <= 0xffffffff) {
                payload[`native_host_${name}_dump_worker_exit_code`] = workerExitCode;
            }
        }
        if (status !== 'completed') {
            const progress = ownValue(snapshot, `nativeHost${field}DumpWorkerProgressStatus`);
            const stage = ownValue(snapshot, `nativeHost${field}DumpWorkerStage`);
            if (progress === 'collected' && typeof stage === 'string' && [
                'worker_request',
                'open_process',
                'create_dump',
                'write_dump',
                'dump_size'
            ].includes(stage)) {
                payload[`native_host_${name}_dump_worker_progress_status`] = progress;
                payload[`native_host_${name}_dump_worker_stage`] = stage;
            } else if (progress === 'missing' || progress === 'invalid' || progress === 'unavailable') {
                payload[`native_host_${name}_dump_worker_progress_status`] = progress;
            }
        }
    }
    return payload;
};
/** Available without Native, Account, disk or network, including before Adapter initialization. */ const startupDiagnosticsPayload = (config)=>{
    const payload = {
        diagnostic_schema: 1
    };
    try {
        const osRelease = numericVersion((0,external_node_os_namespaceObject.release)());
        if (osRelease) {
            payload.os_release = osRelease;
            if (process.platform === 'win32') {
                payload.windows_build = Number(osRelease.split('.')[2] ?? 0);
            }
        }
        payload.process_arch = (0,external_node_os_namespaceObject.arch)();
        const osMachine = (0,external_node_os_namespaceObject.machine)();
        if ([
            'x86_64',
            'AMD64',
            'arm64',
            'aarch64',
            'i386',
            'i686',
            'ARM64',
            'armv7l'
        ].includes(osMachine)) {
            payload.os_arch = osMachine;
        }
        for (const key of [
            'electron',
            'node',
            'chrome'
        ]){
            const version = numericVersion(process.versions[key]);
            if (version) {
                payload[`${key}_version`] = version;
            }
        }
        payload.cpu_count = (0,external_node_os_namespaceObject.cpus)().length;
        payload.memory_total_mb = Math.floor((0,external_node_os_namespaceObject.totalmem)() / 1048576);
        payload.memory_free_mb = Math.floor((0,external_node_os_namespaceObject.freemem)() / 1048576);
        payload.process_rss_mb = Math.floor(process.memoryUsage().rss / 1048576);
    } catch  {
    // Even resource-starved launches should still report their stage and original error.
    }
    try {
        const snapshot = config?.startupDiagnostics?.getSnapshot();
        if (!snapshot) {
            return payload;
        }
        if (/^[0-9a-f-]{36}$/u.test(snapshot.attemptId)) {
            payload.launch_attempt_id = snapshot.attemptId;
        }
        if (stages.has(snapshot.stage)) {
            payload.launch_stage = snapshot.stage;
        }
        if (finiteInteger(snapshot.elapsedMs) && snapshot.elapsedMs >= 0) {
            payload.launch_elapsed_ms = snapshot.elapsedMs;
        }
        if (finiteInteger(snapshot.stageElapsedMs) && snapshot.stageElapsedMs >= 0) {
            payload.stage_elapsed_ms = snapshot.stageElapsedMs;
        }
        if (snapshot.error !== undefined) {
            for (const [key, value] of Object.entries(startupErrorDiagnostic(snapshot.error))){
                payload[`launch_error_${key}`] = value;
            }
        }
        for (const [key, runtime] of [
            [
                'web_runtime_at_launch_failure',
                snapshot.webRuntimeAtFailure
            ],
            [
                'web_runtime',
                snapshot.webRuntime
            ]
        ]){
            const diagnostic = webRuntimeDiagnostic(runtime, key === 'web_runtime');
            if (Object.keys(diagnostic).length > 0) {
                payload[key] = diagnostic;
            }
        }
        for (const [host, suffix] of [
            [
                snapshot.nativeHostAtFailure,
                '_at_launch_failure'
            ],
            [
                snapshot.nativeHost,
                ''
            ]
        ]){
            for (const [key, value] of Object.entries(nativeHostDiagnostic(host))){
                if (suffix && key.startsWith('native_host_linux_post_termination_')) {
                    continue;
                }
                payload[`${key}${suffix}`] = value;
            }
        }
    } catch  {
    // An optional observer must not mask the original failure or block reporting.
    }
    return payload;
};

;

export { diagnostics_errorCodes, errorNames, startupPhases, startupPathKeys, startupResourceKinds, protocolPhases, protocolOperations, startupOperations, accountConfigurationFields, accountValidationRules, stages, diagnostics_signals, ownErrorValue, finiteInteger, startupErrorDiagnostic, numericVersion, webRuntimeChildErrorDetail, webRuntimeChildError, webParentProcessSample, webModuleLoad, webHealthConsole, webHealthTimings, webResourceDiagnostic, webRuntimeDiagnostic, nativeSpawnProbeDiagnostic, nativeHostDiagnostic, startupDiagnosticsPayload };
