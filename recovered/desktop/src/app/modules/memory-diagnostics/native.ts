import { isMemoryBytes } from '../../../modules/memory-diagnostics/protocol';
import { protocol_memoryKiBToBytes } from '../../../modules/memory-diagnostics/protocol';
import * as external_node_child_process_namespaceObject from 'node:child_process';




/**
 * Only Unix platforms shell out to `/bin/ps`. Windows uses direct Win32 APIs
 * (`OpenProcess` + `GetProcessMemoryInfo` + `GetProcessTimes`) inside
 * `today-windows-foreground.node` to avoid spawning `powershell.exe`.
 */ const nativeMemoryCommand = (platform, pid)=>{
    if (!Number.isSafeInteger(pid) || pid <= 0) {
        return undefined;
    }
    if (platform === 'darwin' || platform === 'linux') {
        return {
            file: '/bin/ps',
            args: [
                '-p',
                String(pid),
                '-o',
                'pid=',
                '-o',
                'rss=',
                '-o',
                'lstart='
            ]
        };
    }
    return undefined;
};
const parseWindowsNativeMemorySample = (sample)=>{
    if (!sample) {
        return undefined;
    }
    const { workingSetBytes, privateBytes, creationTime } = sample;
    if (!isMemoryBytes(workingSetBytes) || !isMemoryBytes(privateBytes) || !isMemoryBytes(creationTime)) {
        return undefined;
    }
    return {
        metrics: {
            workingSetBytes,
            privateBytes
        },
        creationTime
    };
};
const parseNativeMemory = (platform, pid, output)=>{
    if (platform === 'win32') {
        const match = /^(\d+)\|(\d+)\|(\d+)\|(\d+)$/u.exec(output.trim());
        if (!match || Number(match[1]) !== pid) {
            return undefined;
        }
        return parseWindowsNativeMemorySample({
            workingSetBytes: Number(match[2]),
            privateBytes: Number(match[3]),
            creationTime: Number(match[4])
        });
    }
    const match = /^\s*(\d+)\s+(\d+)\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s*$/u.exec(output);
    if (!match || Number(match[1]) !== pid) {
        return undefined;
    }
    const rssBytes = protocol_memoryKiBToBytes(Number(match[2]));
    const creationTime = Date.parse(`${match[3]} UTC`);
    if (rssBytes === undefined || !isMemoryBytes(creationTime)) {
        return undefined;
    }
    return {
        metrics: {
            rssBytes
        },
        creationTime
    };
};
const sampleNativeMemory = async (pid, options)=>{
    const platform = options?.platform ?? process.platform;
    const base = {
        pid,
        role: 'native_host',
        source: 'native_process'
    };
    if (!Number.isSafeInteger(pid) || pid <= 0) {
        return {
            ...base,
            sampledAt: Date.now(),
            status: 'unsupported'
        };
    }
    if (platform === 'win32') {
        const query = options?.queryWindowsProcessMemory;
        if (typeof query !== 'function') {
            return {
                ...base,
                sampledAt: Date.now(),
                status: 'unavailable'
            };
        }
        try {
            const sample = parseWindowsNativeMemorySample(query(pid));
            return {
                ...base,
                sampledAt: Date.now(),
                status: sample ? 'ok' : 'unavailable',
                ...sample
            };
        } catch  {
            return {
                ...base,
                sampledAt: Date.now(),
                status: 'unavailable'
            };
        }
    }
    const command = nativeMemoryCommand(platform, pid);
    if (!command) {
        return {
            ...base,
            sampledAt: Date.now(),
            status: 'unsupported'
        };
    }
    return await new Promise((resolve)=>{
        (0,external_node_child_process_namespaceObject.execFile)(command.file, [
            ...command.args
        ], {
            encoding: 'utf8',
            timeout: 2000,
            maxBuffer: 4096,
            windowsHide: true,
            env: {
                ...process.env,
                LC_ALL: 'C',
                TZ: 'UTC'
            }
        }, (error, stdout)=>{
            const sample = error ? undefined : parseNativeMemory(platform, pid, stdout);
            const timedOut = error?.killed && error.code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
            resolve({
                ...base,
                sampledAt: Date.now(),
                status: sample ? 'ok' : timedOut ? 'timed_out' : 'unavailable',
                ...sample
            });
        });
    });
};

;

export { nativeMemoryCommand, parseWindowsNativeMemorySample, parseNativeMemory, sampleNativeMemory };
