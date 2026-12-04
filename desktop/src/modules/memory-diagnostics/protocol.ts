
const MEMORY_SAMPLE_REQUEST_CHANNEL = 'desktop-memory:sample';
const MEMORY_SAMPLE_RESPONSE_CHANNEL = 'desktop-memory:sample-result';
const MEMORY_SAMPLE_TIMEOUT_MS = 2000;
const metricKeys = new Set([
    'physFootprintBytes',
    'rssBytes',
    'workingSetBytes',
    'heapUsedBytes',
    'heapTotalBytes',
    'totalPhysicalBytes',
    'mallocedBytes',
    'externalBytes',
    'arrayBuffersBytes',
    'privateBytes',
    'blinkAllocatedBytes',
    'blinkTotalBytes',
    'resourceImagesBytes',
    'resourceImagesLiveBytes',
    'resourceScriptsBytes',
    'resourceCssBytes',
    'resourceFontsBytes'
]);
const protocol_isRecord = (value)=>typeof value === 'object' && value !== null && !Array.isArray(value);
const isMemoryBytes = (value)=>typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isIdentifier = (value)=>typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,128}$/u.test(value);
const hasRequestFields = (value)=>isIdentifier(value.runId) && isIdentifier(value.sampleId) && isIdentifier(value.requestId);
const isMemorySampleRequest = (value)=>protocol_isRecord(value) && Object.keys(value).length === 3 && hasRequestFields(value);
const isMemorySampleResponse = (value)=>{
    if (!protocol_isRecord(value) || !hasRequestFields(value)) {
        return false;
    }
    const keys = new Set([
        'runId',
        'sampleId',
        'requestId',
        'pid',
        'sampledAt',
        'status',
        'creationTime',
        'metrics'
    ]);
    if (Object.keys(value).some((key)=>!keys.has(key)) || !isMemoryBytes(value.pid) || value.pid === 0 || !isMemoryBytes(value.sampledAt) || value.creationTime !== undefined && !isMemoryBytes(value.creationTime) || ![
        'ok',
        'unsupported',
        'unavailable'
    ].includes(value.status)) {
        return false;
    }
    if (value.metrics === undefined) {
        return value.status !== 'ok';
    }
    return value.status === 'ok' && protocol_isRecord(value.metrics) && Object.keys(value.metrics).length > 0 && Object.entries(value.metrics).every(([key, bytes])=>metricKeys.has(key) && isMemoryBytes(bytes));
};
/** Electron process memory APIs report KiB; Node memoryUsage already reports bytes. */ const protocol_memoryKiBToBytes = (value)=>{
    if (!isMemoryBytes(value) || !Number.isSafeInteger(value * 1024)) {
        return undefined;
    }
    return value * 1024;
};

;

export { MEMORY_SAMPLE_REQUEST_CHANNEL, MEMORY_SAMPLE_RESPONSE_CHANNEL, MEMORY_SAMPLE_TIMEOUT_MS, metricKeys, protocol_isRecord, isMemoryBytes, isIdentifier, hasRequestFields, isMemorySampleRequest, isMemorySampleResponse, protocol_memoryKiBToBytes };
