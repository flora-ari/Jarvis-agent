import { NATIVE_DUMP_MAX_BYTES } from './consts';
import { NATIVE_CAPTURE_FAILURE_STAGES } from './consts';
import { NATIVE_CAPTURE_WORKER_STAGES } from './consts';
import { NATIVE_DUMP_UUID } from './consts';
import { base_RuntimeEnvironment } from '../../../../../../packages/platform-interface/contract/base';
import * as external_node_fs_namespaceObject from 'node:fs';





const preparePrivateDumpDirectory = (path)=>{
    try {
        (0,external_node_fs_namespaceObject.mkdirSync)(path, {
            mode: 448
        });
    } catch (error) {
        if (error.code !== 'EEXIST') {
            throw error;
        }
    }
    const state = (0,external_node_fs_namespaceObject.lstatSync)(path);
    if (!state.isDirectory() || state.isSymbolicLink()) {
        throw new Error('The native dump directory is unavailable.');
    }
};
const readPrivateDumpFile = (path, maximumBytes)=>{
    const state = (0,external_node_fs_namespaceObject.lstatSync)(path);
    if (!state.isFile() || state.isSymbolicLink() || state.size > maximumBytes) {
        throw new Error('The native dump metadata is invalid.');
    }
    const descriptor = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
    try {
        const opened = (0,external_node_fs_namespaceObject.fstatSync)(descriptor);
        if (!opened.isFile() || opened.ino !== state.ino || opened.dev !== state.dev || opened.size > maximumBytes) {
            throw new Error('The native dump metadata changed.');
        }
        const buffer = Buffer.alloc(maximumBytes + 1);
        let offset = 0;
        while(offset < buffer.length){
            const size = (0,external_node_fs_namespaceObject.readSync)(descriptor, buffer, offset, buffer.length - offset, null);
            if (size === 0) {
                break;
            }
            offset += size;
        }
        if (offset > maximumBytes) {
            throw new Error('The native dump metadata is oversized.');
        }
        return buffer.subarray(0, offset).toString('utf8');
    } finally{
        (0,external_node_fs_namespaceObject.closeSync)(descriptor);
    }
};
const writeDumpManifest = (path, manifest)=>{
    writePrivateDumpText(path, JSON.stringify(manifest));
};
const writePrivateDumpText = (path, contents)=>{
    const descriptor = (0,external_node_fs_namespaceObject.openSync)(path, 'wx', 384);
    try {
        (0,external_node_fs_namespaceObject.writeFileSync)(descriptor, contents);
        (0,external_node_fs_namespaceObject.fsyncSync)(descriptor);
    } finally{
        (0,external_node_fs_namespaceObject.closeSync)(descriptor);
    }
};
/** Revoke the positive authorization before unlinking, including delete-denied filesystems. */ const disarmLaunchCapture = (path)=>{
    const state = (0,external_node_fs_namespaceObject.lstatSync)(path);
    if (!state.isFile() || state.isSymbolicLink() || state.size !== 2) {
        throw new Error('The native launch authorization is invalid.');
    }
    const descriptor = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_WRONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
    try {
        const opened = (0,external_node_fs_namespaceObject.fstatSync)(descriptor);
        if (!opened.isFile() || opened.ino !== state.ino || opened.dev !== state.dev) {
            throw new Error('The native launch authorization changed.');
        }
        (0,external_node_fs_namespaceObject.writeFileSync)(descriptor, '0\n');
        (0,external_node_fs_namespaceObject.fsyncSync)(descriptor);
    } finally{
        (0,external_node_fs_namespaceObject.closeSync)(descriptor);
    }
};
/** Reads only the bounded completion record; legacy markers never imply a Host exit code. */ const readMonitorCompletion = (path)=>{
    try {
        const text = readPrivateDumpFile(path, 256).trim();
        if (text === '1') {
            return {
                version: 0
            };
        }
        const value = JSON.parse(text);
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            return undefined;
        }
        const entry = value;
        if (entry.version !== 1 || entry.source !== 'debug_event' && entry.source !== 'process_handle' || !Number.isSafeInteger(entry.exitCode) || entry.exitCode < 0 || entry.exitCode > 0xffffffff) {
            return undefined;
        }
        const exceptionCode = entry.exceptionCode;
        const fatalMarker = entry.fatalMarker;
        return {
            version: 1,
            source: entry.source,
            exitCode: entry.exitCode,
            ...exceptionCode !== undefined && Number.isSafeInteger(exceptionCode) && exceptionCode > 0 && exceptionCode <= 0xffffffff ? {
                exceptionCode
            } : {},
            ...fatalMarker === 'clr_failfast_debug_string' || fatalMarker === 'managed_fatal_catch' ? {
                fatalMarker
            } : {}
        };
    } catch  {
        return undefined;
    }
};
const readCaptureStatus = (path, maximumBytes = NATIVE_DUMP_MAX_BYTES)=>{
    try {
        const value = JSON.parse(readPrivateDumpFile(path, 2048));
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            return undefined;
        }
        const entry = value;
        if (entry.version !== 1 || ![
            'completed',
            'failed',
            'timeout',
            'oversize',
            'budget_exhausted'
        ].includes(entry.status ?? '') || ![
            'clr_fatal',
            'second_chance_exception',
            'clr_failfast_debug_string',
            'clr_fatal_exit',
            'managed_fatal_catch',
            'startup_stdout_closed',
            'startup_nonzero_exit'
        ].includes(entry.captureReason ?? '') || !Number.isSafeInteger(entry.captureDurationMs) || entry.captureDurationMs < 0 || entry.captureDurationMs > 30000 || entry.status === 'completed' && entry.captureDurationMs > 10000 || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || entry.bytes > maximumBytes || !Number.isSafeInteger(entry.triggerThreadId) || entry.triggerThreadId < 0 || entry.triggerThreadId > 0xffffffff) {
            return undefined;
        }
        const failureStage = entry.status !== 'completed' && NATIVE_CAPTURE_FAILURE_STAGES.some((stage)=>stage === entry.failureStage) ? entry.failureStage : undefined;
        const win32ErrorCode = failureStage !== undefined && Number.isSafeInteger(entry.win32ErrorCode) && entry.win32ErrorCode > 0 && entry.win32ErrorCode <= 0xffffffff ? entry.win32ErrorCode : undefined;
        const workerExitCode = entry.status === 'failed' && failureStage === 'worker_exit' && win32ErrorCode === undefined && Number.isSafeInteger(entry.workerExitCode) && entry.workerExitCode > 0 && entry.workerExitCode <= 0xffffffff ? entry.workerExitCode : undefined;
        let workerProgressStatus;
        let workerStage;
        if (entry.status !== 'completed') {
            if (entry.workerProgressStatus === 'collected' && NATIVE_CAPTURE_WORKER_STAGES.some((stage)=>stage === entry.workerStage)) {
                workerProgressStatus = 'collected';
                workerStage = entry.workerStage;
            } else if (entry.workerProgressStatus === 'missing' || entry.workerProgressStatus === 'invalid' || entry.workerProgressStatus === 'unavailable') {
                workerProgressStatus = entry.workerProgressStatus;
            }
        }
        return {
            version: 1,
            status: entry.status,
            captureReason: entry.captureReason,
            captureDurationMs: entry.captureDurationMs,
            bytes: entry.bytes,
            triggerThreadId: entry.triggerThreadId,
            ...failureStage === undefined ? {} : {
                failureStage
            },
            ...win32ErrorCode === undefined ? {} : {
                win32ErrorCode
            },
            ...workerExitCode === undefined ? {} : {
                workerExitCode
            },
            ...workerProgressStatus === undefined ? {} : {
                workerProgressStatus
            },
            ...workerStage === undefined ? {} : {
                workerStage
            }
        };
    } catch  {
        return undefined;
    }
};
const readDumpManifest = (path, expectedId)=>{
    const value = JSON.parse(readPrivateDumpFile(path, 2048));
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('The native dump manifest is invalid.');
    }
    const entry = value;
    if (entry.version !== 1 || entry.id !== expectedId || !NATIVE_DUMP_UUID.test(expectedId) || typeof entry.launchAttemptId !== 'string' || !NATIVE_DUMP_UUID.test(entry.launchAttemptId) || typeof entry.appVersion !== 'string' || !/^[0-9A-Za-z.+_-]{1,100}$/u.test(entry.appVersion) || !Object.values(base_RuntimeEnvironment).includes(entry.environment) || typeof entry.createdAt !== 'number' || !Number.isSafeInteger(entry.createdAt) || entry.createdAt <= 0 || entry.createdAt > Date.now() + 60000) {
        throw new Error('The native dump manifest is invalid.');
    }
    return entry;
};

;

export { preparePrivateDumpDirectory, readPrivateDumpFile, writeDumpManifest, writePrivateDumpText, disarmLaunchCapture, readMonitorCompletion, readCaptureStatus, readDumpManifest };
