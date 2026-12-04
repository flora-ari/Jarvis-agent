import { NATIVE_MINIDUMP_MAX_SOURCE_BYTES } from './consts';
import { CRASH_UPLOAD_UUID } from './consts';
import { CrashQueueFailure } from './queue-type';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';






/** Validate the minidump header and stream directory, rather than just a file extension. */ const isWindowsMinidump = (bytes)=>{
    if (bytes.length < 32 || bytes.length > NATIVE_MINIDUMP_MAX_SOURCE_BYTES || bytes.toString('ascii', 0, 4) !== 'MDMP' || (bytes.readUInt32LE(4) & 0xffff) !== 0xa793 || (bytes.readUInt32LE(24) & 0x2) !== 0) {
        return false;
    }
    const streamCount = bytes.readUInt32LE(8);
    const directory = bytes.readUInt32LE(12);
    if (streamCount === 0 || streamCount > 1024 || directory < 32 || directory + streamCount * 12 > bytes.length) {
        return false;
    }
    let hasSystemInfo = false;
    let hasThreads = false;
    for(let index = 0; index < streamCount; index += 1){
        const entry = directory + index * 12;
        const kind = bytes.readUInt32LE(entry);
        const size = bytes.readUInt32LE(entry + 4);
        const offset = bytes.readUInt32LE(entry + 8);
        if (offset > bytes.length || size > bytes.length - offset || kind === 9) {
            // Memory64ListStream belongs to full-memory dumps, which are never accepted here.
            return false;
        }
        if (kind === 7 && size >= 56 && bytes.readUInt32LE(offset + 20) === 2) {
            hasSystemInfo = true;
        }
        if ((kind === 3 || kind === 8) && size >= 4) {
            const threadCount = bytes.readUInt32LE(offset);
            const threadSize = kind === 3 ? 48 : 64;
            // DbgHelp's EXIT_PROCESS_DEBUG_EVENT fallback can write a valid empty thread list.
            hasThreads = threadCount <= 65536 && 4 + threadCount * threadSize <= size;
        }
    }
    return hasSystemInfo && hasThreads;
};
/** Main-only input: a trusted private spool directory and a generated basename, never wire data. */ const readNativeMinidump = (sourceDirectory, fileName)=>{
    if (!(0,external_node_path_.isAbsolute)(sourceDirectory) || fileName.length !== 40 || !fileName.endsWith('.dmp') || !CRASH_UPLOAD_UUID.test(fileName.slice(0, -4))) {
        throw new CrashQueueFailure('snapshot', 'invalid_source');
    }
    let file;
    try {
        const directory = (0,external_node_fs_namespaceObject.lstatSync)(sourceDirectory);
        if (!directory.isDirectory() || directory.isSymbolicLink()) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        const path = (0,external_node_path_.join)(sourceDirectory, fileName);
        const before = (0,external_node_fs_namespaceObject.lstatSync)(path);
        if (!before.isFile() || before.isSymbolicLink() || before.size < 32 || before.size > NATIVE_MINIDUMP_MAX_SOURCE_BYTES) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        file = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
        const actual = (0,external_node_fs_namespaceObject.fstatSync)(file);
        const currentDirectory = (0,external_node_fs_namespaceObject.lstatSync)(sourceDirectory);
        if (!actual.isFile() || actual.dev !== before.dev || actual.ino !== before.ino || actual.size !== before.size || !currentDirectory.isDirectory() || currentDirectory.isSymbolicLink() || currentDirectory.dev !== directory.dev || currentDirectory.ino !== directory.ino) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        const bytes = Buffer.alloc(before.size + 1);
        let offset = 0;
        while(offset < bytes.length){
            const read = (0,external_node_fs_namespaceObject.readSync)(file, bytes, offset, bytes.length - offset, null);
            if (read === 0) {
                break;
            }
            offset += read;
        }
        const source = bytes.subarray(0, offset);
        if (offset !== before.size || !isWindowsMinidump(source)) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        return source;
    } catch (error) {
        if (error instanceof CrashQueueFailure) {
            throw error;
        }
        throw new CrashQueueFailure('snapshot', 'storage_failed', error);
    } finally{
        if (file !== undefined) {
            (0,external_node_fs_namespaceObject.closeSync)(file);
        }
    }
};

;

export { isWindowsMinidump, readNativeMinidump };
