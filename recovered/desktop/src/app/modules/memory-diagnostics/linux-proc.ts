import { protocol_memoryKiBToBytes } from '../../../modules/memory-diagnostics/protocol';
import { isMemoryBytes } from '../../../modules/memory-diagnostics/protocol';
import * as external_node_fs_namespaceObject from 'node:fs';




const LINUX_USER_HZ = 100;
const defaultReadTextFile = (path)=>(0,external_node_fs_namespaceObject.readFileSync)(path, 'utf8');
let cachedBootTimeSeconds;
const parseLinuxSmapsRollup = (content)=>{
    const privateCleanMatch = /^Private_Clean:\s*(\d+)\s*kB$/mu.exec(content);
    const privateDirtyMatch = /^Private_Dirty:\s*(\d+)\s*kB$/mu.exec(content);
    if (!privateCleanMatch || !privateDirtyMatch) {
        return undefined;
    }
    const privateCleanBytes = protocol_memoryKiBToBytes(Number(privateCleanMatch[1]));
    const privateDirtyBytes = protocol_memoryKiBToBytes(Number(privateDirtyMatch[1]));
    if (privateCleanBytes === undefined || privateDirtyBytes === undefined) {
        return undefined;
    }
    const privateBytes = privateCleanBytes + privateDirtyBytes;
    if (!isMemoryBytes(privateBytes)) {
        return undefined;
    }
    const rssMatch = /^Rss:\s*(\d+)\s*kB$/mu.exec(content);
    const rssBytes = rssMatch ? protocol_memoryKiBToBytes(Number(rssMatch[1])) : undefined;
    return {
        privateBytes,
        ...rssBytes === undefined ? {} : {
            rssBytes
        }
    };
};
const parseLinuxBootTimeSeconds = (procStatContent)=>{
    const match = /^btime\s+(\d+)\b/mu.exec(procStatContent);
    if (!match) {
        return undefined;
    }
    const value = Number(match[1]);
    return Number.isSafeInteger(value) && value > 0 ? value : undefined;
};
const parseLinuxProcStartTimeMs = (pidStatContent, bootTimeSeconds, ticksPerSecond = LINUX_USER_HZ)=>{
    if (!Number.isSafeInteger(bootTimeSeconds) || bootTimeSeconds <= 0 || !Number.isSafeInteger(ticksPerSecond) || ticksPerSecond <= 0) {
        return undefined;
    }
    const closingParen = pidStatContent.lastIndexOf(')');
    if (closingParen < 0) {
        return undefined;
    }
    const fields = pidStatContent.slice(closingParen + 1).trim().split(/\s+/u);
    // Field 3 (state) is index 0 after ')'; field 22 (starttime) is index 19.
    const startTicksRaw = fields[19];
    if (!startTicksRaw || !/^\d+$/u.test(startTicksRaw)) {
        return undefined;
    }
    const startTicks = Number(startTicksRaw);
    if (!Number.isSafeInteger(startTicks) || startTicks < 0) {
        return undefined;
    }
    const creationTime = Math.round(bootTimeSeconds * 1000 + startTicks * 1000 / ticksPerSecond);
    return isMemoryBytes(creationTime) ? creationTime : undefined;
};
const readBootTimeSeconds = (readTextFile)=>{
    if (readTextFile === defaultReadTextFile && cachedBootTimeSeconds !== undefined) {
        return cachedBootTimeSeconds ?? undefined;
    }
    try {
        const parsed = parseLinuxBootTimeSeconds(readTextFile('/proc/stat'));
        if (readTextFile === defaultReadTextFile) {
            cachedBootTimeSeconds = parsed ?? null;
        }
        return parsed;
    } catch  {
        if (readTextFile === defaultReadTextFile) {
            cachedBootTimeSeconds = null;
        }
        return undefined;
    }
};
const readLinuxProcessFootprint = (pid, readTextFile = defaultReadTextFile)=>{
    if (!Number.isSafeInteger(pid) || pid <= 0) {
        return undefined;
    }
    try {
        return parseLinuxSmapsRollup(readTextFile(`/proc/${pid}/smaps_rollup`));
    } catch  {
        return undefined;
    }
};
const readLinuxProcessMemory = (pid, readTextFile = defaultReadTextFile)=>{
    const footprint = readLinuxProcessFootprint(pid, readTextFile);
    if (!footprint) {
        return undefined;
    }
    const bootTimeSeconds = readBootTimeSeconds(readTextFile);
    let creationTime;
    if (bootTimeSeconds !== undefined) {
        try {
            creationTime = parseLinuxProcStartTimeMs(readTextFile(`/proc/${pid}/stat`), bootTimeSeconds);
        } catch  {
            creationTime = undefined;
        }
    }
    return {
        ...footprint,
        ...creationTime === undefined ? {} : {
            creationTime
        }
    };
};

;

export { LINUX_USER_HZ, defaultReadTextFile, cachedBootTimeSeconds, parseLinuxSmapsRollup, parseLinuxBootTimeSeconds, parseLinuxProcStartTimeMs, readBootTimeSeconds, readLinuxProcessFootprint, readLinuxProcessMemory };
