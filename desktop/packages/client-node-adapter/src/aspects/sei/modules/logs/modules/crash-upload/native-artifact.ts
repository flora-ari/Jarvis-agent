import { NATIVE_FULL_DUMP_MAX_SOURCE_BYTES } from './consts';
import { NATIVE_MINIDUMP_MAX_SOURCE_BYTES } from './consts';
import { CRASH_UPLOAD_UUID } from './consts';
import { CrashQueueFailure } from './queue-type';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';







const nativeArtifactMaximum = (kind)=>{
    if (kind === 'windows_native_full_dump') {
        return NATIVE_FULL_DUMP_MAX_SOURCE_BYTES;
    }
    if (kind === 'windows_native_fatal_stderr') {
        return (/* inlined export .NATIVE_FATAL_STDERR_MAX_SOURCE_BYTES */65536);
    }
    return NATIVE_MINIDUMP_MAX_SOURCE_BYTES;
};
const nativeArtifactSourceName = (kind)=>{
    if (kind === 'windows_native_fatal_stderr') {
        return 'source.txt';
    }
    return 'source.dmp';
};
const readAt = (file, length, position)=>{
    const bytes = Buffer.alloc(length);
    let offset = 0;
    while(offset < length){
        const count = (0,external_node_fs_namespaceObject.readSync)(file, bytes, offset, length - offset, position + offset);
        if (count === 0) {
            return undefined;
        }
        offset += count;
    }
    return bytes;
};
/** Validate directory and referenced full-memory ranges without allocating the process image. */ const isWindowsFullDumpFile = (file, size)=>{
    if (size < 32 || size > NATIVE_FULL_DUMP_MAX_SOURCE_BYTES) {
        return false;
    }
    const header = readAt(file, 32, 0);
    if (!header || header.toString('ascii', 0, 4) !== 'MDMP' || (header.readUInt32LE(4) & 0xffff) !== 0xa793 || (header.readUInt32LE(24) & 0x2) === 0) {
        return false;
    }
    const streamCount = header.readUInt32LE(8);
    const directoryOffset = header.readUInt32LE(12);
    if (streamCount === 0 || streamCount > 1024 || directoryOffset < 32 || directoryOffset + streamCount * 12 > size) {
        return false;
    }
    const directory = readAt(file, streamCount * 12, directoryOffset);
    if (!directory) {
        return false;
    }
    let hasSystemInfo = false;
    let hasThreads = false;
    let hasFullMemory = false;
    for(let index = 0; index < streamCount; index += 1){
        const entry = index * 12;
        const kind = directory.readUInt32LE(entry);
        const length = directory.readUInt32LE(entry + 4);
        const offset = directory.readUInt32LE(entry + 8);
        if (offset > size || length > size - offset) {
            return false;
        }
        if (kind === 7 && length >= 56) {
            const info = readAt(file, 56, offset);
            hasSystemInfo = info?.readUInt32LE(20) === 2;
        }
        if ((kind === 3 || kind === 8) && length >= 4) {
            const threads = readAt(file, 4, offset);
            const count = threads?.readUInt32LE(0) ?? 0;
            // A pre-termination Full must still contain the faulting process's live threads.
            hasThreads = count > 0 && count <= 65536 && 4 + count * (kind === 3 ? 48 : 64) <= length;
        }
        if (kind === 9) {
            const memory = length >= 16 ? readAt(file, 16, offset) : undefined;
            if (!memory) {
                return false;
            }
            const count = memory.readBigUInt64LE(0);
            const base = memory.readBigUInt64LE(8);
            if (count === 0n || count > 1048576n || 16n + count * 16n > BigInt(length) || base > BigInt(size)) {
                return false;
            }
            let remaining = BigInt(size) - base;
            for(let range = 0; range < Number(count); range += 1){
                const descriptor = readAt(file, 16, offset + 16 + range * 16);
                if (!descriptor) {
                    return false;
                }
                const bytes = descriptor.readBigUInt64LE(8);
                if (bytes > remaining) {
                    return false;
                }
                remaining -= bytes;
            }
            hasFullMemory = true;
        }
    }
    return hasSystemInfo && hasThreads && hasFullMemory;
};
/** Main-only source: fixed basename, private directory and a held non-symlink file descriptor. */ const openNativeArtifact = (sourceDirectory, fileName, kind)=>{
    const suffix = kind === 'windows_native_full_dump' ? '.full.dmp' : '.fatal-stderr.txt';
    const id = fileName.slice(0, -suffix.length);
    if (![
        'windows_native_full_dump',
        'windows_native_fatal_stderr'
    ].includes(kind) || !(0,external_node_path_.isAbsolute)(sourceDirectory) || !fileName.endsWith(suffix) || id.length !== 36 || !CRASH_UPLOAD_UUID.test(id)) {
        throw new CrashQueueFailure('snapshot', 'invalid_source');
    }
    let file;
    try {
        const directory = (0,external_node_fs_namespaceObject.lstatSync)(sourceDirectory);
        const before = (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(sourceDirectory, fileName));
        if (!directory.isDirectory() || directory.isSymbolicLink() || !before.isFile() || before.isSymbolicLink() || before.size <= 0 || before.size > nativeArtifactMaximum(kind) && kind !== 'windows_native_full_dump') {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        file = (0,external_node_fs_namespaceObject.openSync)((0,external_node_path_.join)(sourceDirectory, fileName), external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
        const actual = (0,external_node_fs_namespaceObject.fstatSync)(file);
        const currentDirectory = (0,external_node_fs_namespaceObject.lstatSync)(sourceDirectory);
        if (!actual.isFile() || actual.dev !== before.dev || actual.ino !== before.ino || actual.size !== before.size || !currentDirectory.isDirectory() || currentDirectory.isSymbolicLink() || currentDirectory.dev !== directory.dev || currentDirectory.ino !== directory.ino || kind === 'windows_native_full_dump' && actual.size <= NATIVE_FULL_DUMP_MAX_SOURCE_BYTES && !isWindowsFullDumpFile(file, actual.size)) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        const opened = file;
        return {
            file: opened,
            size: actual.size,
            modifiedAt: actual.mtimeMs,
            close: ()=>(0,external_node_fs_namespaceObject.closeSync)(opened)
        };
    } catch (error) {
        if (file !== undefined) {
            (0,external_node_fs_namespaceObject.closeSync)(file);
        }
        if (error instanceof CrashQueueFailure) {
            throw error;
        }
        throw new CrashQueueFailure('snapshot', 'storage_failed', error);
    }
};
/** Copy in bounded chunks and hash exactly the immutable bytes committed to the outbox. */ const copyNativeArtifact = (source, destination)=>{
    const output = (0,external_node_fs_namespaceObject.openSync)(destination, 'wx', 384);
    try {
        const hash = (0,external_node_crypto_.createHash)('sha256');
        const bytes = Buffer.alloc(Math.min(source.size, 1024 * 1024));
        let offset = 0;
        while(offset < source.size){
            const count = (0,external_node_fs_namespaceObject.readSync)(source.file, bytes, 0, Math.min(bytes.length, source.size - offset), offset);
            if (count === 0) {
                throw new CrashQueueFailure('snapshot', 'invalid_source');
            }
            let written = 0;
            while(written < count){
                const step = (0,external_node_fs_namespaceObject.writeSync)(output, bytes, written, count - written);
                if (step === 0) {
                    throw new CrashQueueFailure('snapshot', 'storage_failed');
                }
                written += step;
            }
            hash.update(bytes.subarray(0, count));
            offset += count;
        }
        if ((0,external_node_fs_namespaceObject.fstatSync)(source.file).size !== source.size) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        (0,external_node_fs_namespaceObject.fsyncSync)(output);
        return hash.digest('hex');
    } finally{
        (0,external_node_fs_namespaceObject.closeSync)(output);
    }
};

;

export { nativeArtifactMaximum, nativeArtifactSourceName, readAt, isWindowsFullDumpFile, openNativeArtifact, copyNativeArtifact };
