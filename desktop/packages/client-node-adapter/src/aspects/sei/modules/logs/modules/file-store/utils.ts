import * as __wp_5919 from 'node:worker_threads';



const diagnosticLogIds = new Set([
    'client_node_adapter_startup_failed',
    'desktop_launch_crash_detected',
    'desktop_launch_crash'
]);
/** Payloads are produced by the Logs Owner's startup sanitizer, never by reading local logs. */ const serializeDiagnosticEntries = (entries)=>{
    if (entries.length > (/* inlined export .FILE_LOG_DIAGNOSTIC_MAX_ENTRIES */2)) {
        return undefined;
    }
    const lines = [];
    let attemptId;
    let byteLength = 0;
    try {
        for (const entry of entries){
            const entryAttemptId = entry.payload?.launch_attempt_id;
            if (entry.anonymous !== true || entry.layer !== 'node' || !diagnosticLogIds.has(entry.id) || typeof entryAttemptId !== 'string' || !/^[0-9a-f-]{36}$/u.test(entryAttemptId) || attemptId !== undefined && entryAttemptId !== attemptId) {
                return undefined;
            }
            attemptId = entryAttemptId;
            // Do not carry user/device identity or future top-level enrichment into automatic uploads.
            const line = `${JSON.stringify({
                id: entry.id,
                level: entry.level,
                payload: entry.payload,
                anonymous: true,
                platform: entry.platform,
                layer: entry.layer,
                time: entry.time,
                app_version: entry.app_version,
                runtime_environment: entry.runtime_environment
            })}\n`;
            byteLength += Buffer.byteLength(line);
            if (byteLength > (/* inlined export .FILE_LOG_DIAGNOSTIC_MAX_BYTES */65536)) {
                return undefined;
            }
            lines.push(line);
        }
    } catch  {
        return undefined;
    }
    return lines.join('');
};
const readEntryTime = (line)=>{
    try {
        const value = JSON.parse(line);
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
            return undefined;
        }
        const time = value.time;
        if (typeof time !== 'number' || !Number.isFinite(time)) {
            return undefined;
        }
        return time;
    } catch  {
        return undefined;
    }
};
const resolvePositiveInteger = (value, fallback)=>{
    if (value === undefined || !Number.isFinite(value) || value <= 0) {
        return fallback;
    }
    return Math.max(1, Math.floor(value));
};
const retainNdjson = (source, cutoffTime, maxBytes)=>{
    const sourceLines = source.split('\n');
    const retainedByAge = [];
    let changed = !source.endsWith('\n') && source.length > 0;
    for (const line of sourceLines){
        if (line.length === 0) {
            continue;
        }
        const time = readEntryTime(line);
        if (time === undefined || time < cutoffTime) {
            changed = true;
            continue;
        }
        retainedByAge.push(line);
    }
    const retainedNewestFirst = [];
    let retainedBytes = 0;
    for(let index = retainedByAge.length - 1; index >= 0; index -= 1){
        const line = retainedByAge[index];
        if (line === undefined) {
            continue;
        }
        const lineBytes = Buffer.byteLength(line, 'utf8') + 1;
        if (retainedBytes + lineBytes > maxBytes) {
            changed = true;
            break;
        }
        retainedNewestFirst.push(line);
        retainedBytes += lineBytes;
    }
    const retainedLines = retainedNewestFirst.reverse();
    const contents = retainedLines.length > 0 ? `${retainedLines.join('\n')}\n` : '';
    if (contents !== source) {
        changed = true;
    }
    return {
        contents,
        changed
    };
};

// EXTERNAL MODULE: external "node:worker_threads"
var external_node_worker_threads_ = __wp_5919;
;

export { diagnosticLogIds, serializeDiagnosticEntries, readEntryTime, resolvePositiveInteger, retainNdjson, external_node_worker_threads_ };
