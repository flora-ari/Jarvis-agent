import { WINDOWS_LAUNCH_EVIDENCE_ERROR_CODES } from './consts';
import { base_RuntimeEnvironment } from '../../../../../../../../platform-interface/contract/base';
import { WINDOWS_LAUNCH_EVIDENCE_ID } from './consts';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { WINDOWS_LAUNCH_EVIDENCE_REVISIONS } from './consts';
import * as external_node_util_ from 'node:util';





const utils_uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
// Never invoke getters, proxy traps or user-defined stringification on diagnostic input.
const own = (input, key)=>{
    if (input === null || typeof input !== 'object' || external_node_util_.types.isProxy(input)) {
        return undefined;
    }
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    return descriptor && 'value' in descriptor ? descriptor.value : undefined;
};
const utils_selected = (value, choices)=>typeof value === 'string' && choices.includes(value) ? value : undefined;
const utils_integer = (value, minimum = 0, maximum = 0xffffffff)=>typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum ? value : undefined;
const numberField = (output, input, key, minimum = 0, maximum = 0xffffffff)=>{
    const value = utils_integer(own(input, key), minimum, maximum);
    if (value !== undefined) {
        output[key] = value;
    }
};
const booleanField = (output, input, key)=>{
    const value = own(input, key);
    if (typeof value === 'boolean') {
        output[key] = value;
    }
};
const sanitizeBinary = (input)=>{
    const output = {};
    const acl = own(input, 'acl');
    const aclState = utils_selected(own(acl, 'state'), [
        'allowed',
        'denied',
        'unavailable'
    ]);
    if (aclState) {
        const value = {
            state: aclState
        };
        numberField(value, acl, 'errorCode');
        output.acl = value;
    }
    const signature = own(input, 'signature');
    const signatureState = utils_selected(own(signature, 'state'), [
        'valid',
        'failed',
        'unavailable'
    ]);
    if (signatureState && own(signature, 'mode') === 'cache_only_no_revocation') {
        const value = {
            state: signatureState,
            mode: 'cache_only_no_revocation'
        };
        numberField(value, signature, 'statusCode');
        output.signature = value;
    }
    const location = own(input, 'location');
    const driveType = utils_selected(own(location, 'driveType'), [
        'fixed',
        'remote',
        'removable',
        'other',
        'unknown'
    ]);
    if (driveType) {
        const value = {
            driveType
        };
        booleanField(value, location, 'reparse');
        output.location = value;
    }
    return output;
};
const sanitizeChannel = (input, ids)=>{
    const state = utils_selected(own(input, 'state'), [
        'matched',
        'empty',
        'access_denied',
        'unavailable',
        'limit_reached'
    ]);
    if (!state) {
        return undefined;
    }
    const output = {
        state
    };
    numberField(output, input, 'errorCode');
    const source = own(input, 'items');
    const items = [];
    if (source !== null && typeof source === 'object' && !external_node_util_.types.isProxy(source) && Array.isArray(source)) {
        const length = Math.min(utils_integer(own(source, 'length')) ?? 0, (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_EVENTS */8));
        for(let index = 0; index < length; index += 1){
            const item = own(source, String(index));
            const id = utils_integer(own(item, 'id'));
            const role = utils_selected(own(item, 'role'), [
                'monitor',
                'host'
            ]);
            const delta = utils_integer(own(item, 'timeDeltaMs'), -120000, 15000);
            if (id === undefined || !ids.includes(id) || !role || delta === undefined) {
                continue;
            }
            const value = {
                id,
                role,
                timeDeltaMs: delta
            };
            const callerMatch = utils_selected(own(item, 'callerMatch'), [
                'matched',
                'unknown'
            ]);
            if (callerMatch) {
                value.callerMatch = callerMatch;
            }
            for (const key of [
                'activityId',
                'policyId'
            ]){
                const valueGuid = own(item, key);
                if (typeof valueGuid === 'string' && guid.test(valueGuid)) {
                    value[key] = valueGuid.toLowerCase();
                }
            }
            numberField(value, item, 'verificationError');
            numberField(value, item, 'requestedSigningLevel', 0, 255);
            numberField(value, item, 'validatedSigningLevel', 0, 255);
            items.push(value);
        }
    }
    output.items = items;
    return output;
};
const sanitizeNative = (input)=>{
    if (own(input, 'version') !== 1) {
        return undefined;
    }
    const output = {
        version: 1
    };
    const token = own(input, 'token');
    const state = utils_selected(own(token, 'state'), [
        'collected',
        'unavailable'
    ]);
    if (state) {
        const value = {
            state
        };
        const context = utils_selected(own(token, 'context'), [
            'launch_parent'
        ]);
        const integrity = utils_selected(own(token, 'integrity'), [
            'untrusted',
            'low',
            'medium',
            'high',
            'system',
            'unknown'
        ]);
        if (integrity) {
            value.integrity = integrity;
        }
        if (context) {
            value.context = context;
        }
        for (const key of [
            'elevated',
            'restricted',
            'appContainer'
        ]){
            booleanField(value, token, key);
        }
        numberField(value, token, 'errorCode');
        output.token = value;
    }
    output.monitor = sanitizeBinary(own(input, 'monitor'));
    output.host = sanitizeBinary(own(input, 'host'));
    const events = own(input, 'events');
    const codeIntegrity = sanitizeChannel(own(events, 'codeIntegrity'), [
        3033,
        3077,
        3089
    ]);
    const appLocker = sanitizeChannel(own(events, 'appLocker'), [
        8004
    ]);
    output.events = {
        ...codeIntegrity ? {
            codeIntegrity
        } : {},
        ...appLocker ? {
            appLocker
        } : {}
    };
    return output;
};
const sanitizeTransport = (input)=>{
    const output = {};
    const spawn = utils_selected(own(input, 'nativeHostSpawnState'), [
        'not_started',
        'starting',
        'spawned',
        'failed'
    ]);
    const handshake = utils_selected(own(input, 'nativeHostHandshakeState'), [
        'not_started',
        'request_attempted',
        'request_written',
        'response_received',
        'response_error'
    ]);
    if (spawn) {
        output.nativeHostSpawnState = spawn;
    }
    if (handshake) {
        output.nativeHostHandshakeState = handshake;
    }
    const code = own(input, 'nativeHostErrorCode');
    if (typeof code === 'string' && WINDOWS_LAUNCH_EVIDENCE_ERROR_CODES.includes(code)) {
        output.nativeHostErrorCode = code;
    }
    numberField(output, input, 'nativeHostSpawnErrno', -0x80000000, 0x7fffffff);
    if (own(input, 'nativeHostSpawnSyscall') === 'spawn') {
        output.nativeHostSpawnSyscall = 'spawn';
    }
    const monitor = own(own(input, 'nativeHostMonitorSpawnFallback'), 'probe');
    for (const [key, source] of [
        [
            'monitorSha256',
            monitor
        ],
        [
            'hostSha256',
            input
        ]
    ]){
        const hash = own(source, 'nativeHostSpawnProbeSha256') ?? own(input, key);
        if (typeof hash === 'string' && /^[0-9a-f]{64}$/u.test(hash)) {
            output[key] = hash;
        }
    }
    return Object.keys(output).length ? output : undefined;
};
const sanitizeCollectionFailure = (input)=>{
    const reason = utils_selected(own(input, 'reason'), [
        'child_start_failed',
        'child_exited',
        'binding_unavailable',
        'invalid_result',
        'timed_out',
        'not_ready',
        'interrupted',
        'busy'
    ]);
    if (!reason) {
        return undefined;
    }
    const exitCode = utils_integer(own(input, 'exitCode'), -0x80000000, 0xffffffff);
    return {
        reason,
        ...exitCode === undefined ? {} : {
            exitCode
        }
    };
};
const sanitizeClientNodeWindowsLaunchEvidence = (input)=>{
    const reportId = own(input, 'reportId');
    const launchAttemptId = own(input, 'launchAttemptId');
    const capturedAt = utils_integer(own(input, 'capturedAt'), 0, 8640000000000000);
    const appVersion = own(input, 'appVersion');
    const environment = utils_selected(own(input, 'environment'), Object.values(base_RuntimeEnvironment));
    const revision = utils_selected(own(input, 'revision'), [
        'initial',
        'final',
        'replayed'
    ]);
    const outcome = utils_selected(own(input, 'outcome'), [
        'pending',
        'host_spawned',
        'initialized',
        'spawn_failed',
        'initialization_failed',
        'interrupted'
    ]);
    const collectionState = utils_selected(own(input, 'collectionState'), [
        'pending',
        'completed',
        'timed_out',
        'unavailable'
    ]);
    if (typeof reportId !== 'string' || !utils_uuid.test(reportId) || typeof launchAttemptId !== 'string' || !utils_uuid.test(launchAttemptId) || capturedAt === undefined || typeof appVersion !== 'string' || !/^[0-9A-Za-z.+-]{1,128}$/u.test(appVersion) || !environment || !revision || !outcome || !collectionState) {
        return undefined;
    }
    const evidence = sanitizeNative(own(input, 'evidence'));
    const transport = sanitizeTransport(own(input, 'transport'));
    const collectionFailure = sanitizeCollectionFailure(own(input, 'collectionFailure'));
    const rawError = own(input, 'hostError');
    const hostError = {};
    const code = own(rawError, 'code');
    if (typeof code === 'string' && WINDOWS_LAUNCH_EVIDENCE_ERROR_CODES.includes(code)) {
        hostError.code = code;
    }
    numberField(hostError, rawError, 'errno', -0x80000000, 0x7fffffff);
    if (own(rawError, 'syscall') === 'spawn') {
        hostError.syscall = 'spawn';
    }
    const hostProcessObserved = own(input, 'hostProcessObserved');
    const installationLocation = utils_selected(own(input, 'installationLocation'), [
        'versions',
        'program_files',
        'user_profile',
        'downloads',
        'temp',
        'network',
        'other',
        'unknown'
    ]);
    const hashes = {};
    for (const key of [
        'monitorSha256',
        'hostSha256'
    ]){
        const hash = own(input, key);
        if (typeof hash === 'string' && /^[0-9a-f]{64}$/u.test(hash)) {
            hashes[key] = hash;
        }
    }
    return {
        reportId,
        launchAttemptId,
        capturedAt,
        appVersion,
        environment,
        revision,
        outcome,
        collectionState,
        ...collectionFailure ? {
            collectionFailure
        } : {},
        ...transport ? {
            transport
        } : {},
        ...evidence ? {
            evidence
        } : {},
        ...Object.keys(hostError).length ? {
            hostError
        } : {},
        ...typeof hostProcessObserved === 'boolean' ? {
            hostProcessObserved
        } : {},
        ...installationLocation ? {
            installationLocation
        } : {},
        ...hashes
    };
};
const searchFields = (input)=>{
    const output = {};
    const evidence = input.evidence;
    const events = own(evidence, 'events');
    const fields = [
        [
            'host_spawn_state',
            own(input.transport, 'nativeHostSpawnState')
        ],
        [
            'host_handshake_state',
            own(input.transport, 'nativeHostHandshakeState')
        ],
        [
            'monitor_acl_state',
            own(own(own(evidence, 'monitor'), 'acl'), 'state')
        ],
        [
            'host_acl_state',
            own(own(own(evidence, 'host'), 'acl'), 'state')
        ],
        [
            'monitor_signature_state',
            own(own(own(evidence, 'monitor'), 'signature'), 'state')
        ],
        [
            'monitor_signature_status_code',
            own(own(own(evidence, 'monitor'), 'signature'), 'statusCode')
        ],
        [
            'code_integrity_state',
            own(own(events, 'codeIntegrity'), 'state')
        ],
        [
            'app_locker_state',
            own(own(events, 'appLocker'), 'state')
        ],
        [
            'token_integrity',
            own(own(evidence, 'token'), 'integrity')
        ],
        [
            'token_elevated',
            own(own(evidence, 'token'), 'elevated')
        ],
        [
            'token_context',
            own(own(evidence, 'token'), 'context')
        ],
        [
            'collection_failure_reason',
            input.collectionFailure?.reason
        ],
        [
            'collection_exit_code',
            input.collectionFailure?.exitCode
        ]
    ];
    for (const [key, value] of fields){
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            output[key] = value;
        }
    }
    return output;
};
const windowsLaunchEvidenceEntry = (input)=>({
        id: WINDOWS_LAUNCH_EVIDENCE_ID,
        anonymous: true,
        issue: false,
        level: base_LogLevel.Warning,
        layer: 'node',
        platform: base_ClientRuntimePlatform.Windows,
        app_version: input.appVersion,
        runtime_environment: input.environment,
        time: input.capturedAt,
        payload: {
            diagnostic_report_id: input.reportId,
            launch_attempt_id: input.launchAttemptId,
            captured_at: input.capturedAt,
            revision: input.revision,
            outcome: input.outcome,
            collection_state: input.collectionState,
            ...input.collectionFailure ? {
                collection_failure: input.collectionFailure
            } : {},
            monitor_error: {
                code: 'EPERM',
                errno: -4048,
                syscall: 'spawn'
            },
            original_win32_error_state: 'not_captured',
            ...searchFields(input),
            ...input.transport ? {
                transport: input.transport
            } : {},
            ...input.evidence ? {
                native_evidence: input.evidence
            } : {},
            ...input.hostError ? {
                host_error: input.hostError
            } : {},
            ...input.hostProcessObserved === undefined ? {} : {
                host_process_observed: input.hostProcessObserved
            },
            ...input.monitorSha256 ? {
                monitor_sha256: input.monitorSha256
            } : {},
            ...input.hostSha256 ? {
                host_sha256: input.hostSha256
            } : {},
            ...input.installationLocation ? {
                installation_location: input.installationLocation
            } : {}
        }
    });
const readWindowsLaunchEvidenceSource = (source)=>{
    if (Buffer.byteLength(source) > (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_BYTES */32768)) {
        return undefined;
    }
    try {
        const entry = JSON.parse(source);
        const payload = own(entry, 'payload');
        const input = sanitizeClientNodeWindowsLaunchEvidence({
            reportId: own(payload, 'diagnostic_report_id'),
            launchAttemptId: own(payload, 'launch_attempt_id'),
            capturedAt: own(payload, 'captured_at'),
            appVersion: own(entry, 'app_version'),
            environment: own(entry, 'runtime_environment'),
            revision: own(payload, 'revision'),
            outcome: own(payload, 'outcome'),
            collectionState: own(payload, 'collection_state'),
            collectionFailure: own(payload, 'collection_failure'),
            evidence: own(payload, 'native_evidence'),
            transport: own(payload, 'transport'),
            hostError: own(payload, 'host_error'),
            hostProcessObserved: own(payload, 'host_process_observed'),
            monitorSha256: own(payload, 'monitor_sha256'),
            hostSha256: own(payload, 'host_sha256'),
            installationLocation: own(payload, 'installation_location')
        });
        if (!input || !WINDOWS_LAUNCH_EVIDENCE_REVISIONS.includes(input.revision)) {
            return undefined;
        }
        const expected = windowsLaunchEvidenceEntry(input);
        return (0,external_node_util_.isDeepStrictEqual)(entry, expected) ? expected : undefined;
    } catch  {
        return undefined;
    }
};

;

export { utils_uuid, guid, own, utils_selected, utils_integer, numberField, booleanField, sanitizeBinary, sanitizeChannel, sanitizeNative, sanitizeTransport, sanitizeCollectionFailure, sanitizeClientNodeWindowsLaunchEvidence, searchFields, windowsLaunchEvidenceEntry, readWindowsLaunchEvidenceSource };
