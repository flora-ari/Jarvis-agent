
const crashProcessTypes = new Map([
    [
        'electron_child_crashed',
        'child'
    ],
    [
        'electron_renderer_crashed',
        'renderer'
    ],
    [
        'electron_main_crashed',
        'main'
    ]
]);
const childProcessTypes = new Set([
    'browser',
    'gpu',
    'utility',
    'zygote',
    'sandbox-helper',
    'pepper-plugin',
    'pepper-plugin-broker',
    'unknown'
]);
const crashReasons = new Set([
    'clean-exit',
    'abnormal-exit',
    'killed',
    'crashed',
    'oom',
    'launch-failed',
    'integrity-failure',
    'memory-eviction',
    'uncaught_exception'
]);
const crashServices = new Map([
    [
        'audio service',
        'audio'
    ],
    [
        'audio.mojom.audioservice',
        'audio'
    ],
    [
        'network service',
        'network'
    ],
    [
        'network.mojom.networkservice',
        'network'
    ],
    [
        'gpu',
        'gpu'
    ],
    [
        'gpu process',
        'gpu'
    ],
    [
        'video capture service',
        'video-capture'
    ],
    [
        'video_capture.mojom.videocaptureservice',
        'video-capture'
    ],
    [
        'data decoder service',
        'data-decoder'
    ],
    [
        'data_decoder.mojom.datadecoderservice',
        'data-decoder'
    ],
    [
        'storage service',
        'storage'
    ],
    [
        'storage.mojom.storageservice',
        'storage'
    ],
    [
        'device service',
        'device'
    ],
    [
        'device.mojom.deviceservice',
        'device'
    ]
]);
const boundedLabel = (value)=>{
    if (typeof value !== 'string' || value.length > 128) {
        return undefined;
    }
    const normalized = value.trim().toLowerCase();
    if (normalized.length === 0) {
        return undefined;
    }
    return normalized;
};
const childService = (payload, processType)=>{
    const serviceName = boundedLabel(payload?.service_name);
    const processName = boundedLabel(payload?.process_name);
    const name = serviceName ?? processName;
    if (name !== undefined) {
        return crashServices.get(name) ?? 'other';
    }
    if (processType === 'gpu') {
        return 'gpu';
    }
    return 'unknown';
};
/** A bounded identity shared by local crash throttling and Sentry grouping. */ const resolveElectronCrashIdentity = (id, payload)=>{
    const category = crashProcessTypes.get(id);
    if (category === undefined) {
        return undefined;
    }
    let processType = category;
    let service = category;
    if (category === 'child') {
        const childType = boundedLabel(payload?.child_process_type)?.replaceAll(' ', '-');
        if (childType !== undefined && childProcessTypes.has(childType)) {
            processType = childType;
        }
        service = childService(payload, processType);
    }
    const rawReason = boundedLabel(payload?.reason);
    const reason = rawReason !== undefined && crashReasons.has(rawReason) ? rawReason : 'unknown';
    const rawExitCode = payload?.exit_code;
    let exitCode = 'unknown';
    let exitCodeHex = 'unknown';
    if (typeof rawExitCode === 'number' && Number.isInteger(rawExitCode) && rawExitCode >= -2147483648 && rawExitCode <= 4294967295) {
        exitCode = String(rawExitCode | 0);
        exitCodeHex = `0x${(rawExitCode >>> 0).toString(16).padStart(8, '0')}`;
    }
    return {
        processType,
        service,
        reason,
        exitCode,
        exitCodeHex,
        key: JSON.stringify([
            'crash-v1',
            id,
            processType,
            service,
            reason,
            exitCodeHex
        ])
    };
};

;

export { crashProcessTypes, childProcessTypes, crashReasons, crashServices, boundedLabel, childService, resolveElectronCrashIdentity };
