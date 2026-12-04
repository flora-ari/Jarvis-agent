import { cleanupTemporaryLogs } from '../../../temporary-files/index';
import { assertTemporaryLogCapacity } from '../../../temporary-files/index';
import { protectTemporaryLogPath } from '../../../temporary-files/index';
import { promises_ } from '../../../../../preferences/modules/runtime/index';
import { TEMPORARY_LOG_MAX_BYTES } from '../../../storage-policy/consts';
import { LOCAL_LOG_COLLECTION_BYTES } from '../../../collection-policy/index';
import { FILE_LOG_ARCHIVE_TARGET_SOURCE_BYTES } from './consts';
import { FILE_LOG_ARCHIVE_DIRECTORY_PREFIX } from './consts';
import * as external_node_path_ from 'node:path';
import * as external_node_stream_ from 'node:stream';
import { ZipArchive } from 'archiver';
import * as external_node_stream_promises_namespaceObject from 'node:stream/promises';
import * as external_node_os_namespaceObject from 'node:os';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { postConstruct, injectable } from 'inversify';
















const archive_assertActive = (signal)=>{
    if (signal?.aborted) throw new Error('The local log archive was cancelled.');
};
class FileLogArchive {
    cleanupStaleDirectories() {
        cleanupTemporaryLogs(true);
    }
    async create(snapshot, signal) {
        assertTemporaryLogCapacity('archive');
        const directory = await this.createWorkDirectory();
        const release = protectTemporaryLogPath(directory);
        const originalFileName = `today-desktop-logs-${Date.now()}.zip`;
        let source;
        try {
            archive_assertActive(signal);
            source = await (0,promises_.open)(snapshot.path, 'r');
            const before = await source.stat();
            if (!before.isFile() || before.size > Math.min(TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES)) {
                throw new Error('The local diagnostic snapshot exceeds its temporary budget.');
            }
            const ranges = await this.splitSnapshot(source, signal);
            const archives = [];
            let archiveBytes = 0;
            for (const range of ranges){
                archive_assertActive(signal);
                const fileName = this.resolveChunkFileName(originalFileName, range.chunkIndex);
                const archivePath = (0,external_node_path_.join)(directory, fileName);
                archiveBytes += await this.writeArchive(source, range, archivePath, TEMPORARY_LOG_MAX_BYTES - archiveBytes, signal);
                archives.push({
                    chunkIndex: range.chunkIndex,
                    fileName,
                    path: archivePath,
                    sourceByteLength: range.sourceByteLength
                });
            }
            const after = await source.stat();
            if (after.size !== before.size || after.mtimeMs !== before.mtimeMs) throw new Error('The local diagnostic snapshot changed during archiving.');
            await source.close();
            source = undefined;
            return {
                archives,
                originalFileName,
                remove: async ()=>{
                    try {
                        await this.removeDirectory(directory);
                    } finally{
                        release();
                        cleanupTemporaryLogs(true);
                    }
                }
            };
        } catch (error) {
            try {
                await source?.close();
            } catch  {
            // A close failure must not skip cancellation/output cleanup or mask its original error.
            }
            source = undefined;
            try {
                await this.removeDirectory(directory);
            } finally{
                release();
                cleanupTemporaryLogs(true);
            }
            throw error;
        }
    }
    /** Scan whole-line ranges, then stream the same immutable fd; no source-N copy is written. */ async splitSnapshot(source, signal) {
        const ranges = [];
        let start = 0;
        let part = 0;
        let line = 0;
        let total = 0;
        const flush = ()=>{
            if (!part) return;
            ranges.push({
                chunkIndex: ranges.length,
                sourceByteLength: part,
                start,
                endExclusive: start + part
            });
            start += part;
            part = 0;
        };
        const appendLine = ()=>{
            if (!line) return;
            if (part && part + line > FILE_LOG_ARCHIVE_TARGET_SOURCE_BYTES) flush();
            part += line;
            line = 0;
            if (part >= FILE_LOG_ARCHIVE_TARGET_SOURCE_BYTES) flush();
        };
        archive_assertActive(signal);
        const buffer = Buffer.alloc(64 * 1024);
        for(;;){
            archive_assertActive(signal);
            const { bytesRead } = await source.read(buffer, 0, buffer.length, total);
            if (!bytesRead) break;
            total += bytesRead;
            if (total > Math.min(TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES)) throw new Error('The local diagnostic snapshot exceeds its temporary budget.');
            let cursor = 0;
            for(let newline = buffer.indexOf(0x0a, 0); newline >= 0 && newline < bytesRead; newline = buffer.indexOf(0x0a, cursor)){
                line += newline + 1 - cursor;
                appendLine();
                cursor = newline + 1;
            }
            line += bytesRead - cursor;
        }
        appendLine();
        flush();
        return ranges;
    }
    resolveChunkFileName(originalFileName, chunkIndex) {
        return `${originalFileName.slice(0, -'.zip'.length)}-${chunkIndex}.zip`;
    }
    async writeArchive(source, range, path, budget, signal) {
        const input = external_node_stream_.Readable.from(async function*() {
            let position = range.start;
            while(position < range.endExclusive){
                archive_assertActive(signal);
                const buffer = Buffer.alloc(Math.min(64 * 1024, range.endExclusive - position));
                const { bytesRead } = await source.read(buffer, 0, buffer.length, position);
                if (!bytesRead) throw new Error('The local diagnostic snapshot ended before its selected range.');
                position += bytesRead;
                yield buffer.subarray(0, bytesRead);
            }
        }());
        const output = this.createArchiveOutput(path);
        const archive = new ZipArchive({
            zlib: {
                level: (/* inlined export .FILE_LOG_ARCHIVE_COMPRESSION_LEVEL */9)
            }
        });
        let bytes = 0;
        const limit = new external_node_stream_.Transform({
            transform (chunk, _encoding, callback) {
                if (bytes + chunk.length > budget) {
                    callback(new Error('The local log archive exceeds its temporary budget.'));
                    return;
                }
                bytes += chunk.length;
                callback(null, chunk);
            }
        });
        const inputFinished = (0,external_node_stream_promises_namespaceObject.finished)(input);
        const outputFinished = (0,external_node_stream_promises_namespaceObject.finished)(output);
        const limitFinished = (0,external_node_stream_promises_namespaceObject.finished)(limit);
        const stop = (error)=>{
            input.destroy(error);
            limit.destroy(error);
            output.destroy(error);
            archive.abort();
        };
        const abort = ()=>stop(new Error('The local log archive was cancelled.'));
        archive.once('error', stop);
        limit.once('error', (error)=>{
            input.destroy(error);
            output.destroy(error);
            archive.abort();
        });
        signal?.addEventListener('abort', abort, {
            once: true
        });
        try {
            archive_assertActive(signal);
            archive.pipe(limit).pipe(output);
            archive.append(input, {
                name: 'client.ndjson'
            });
            await Promise.all([
                archive.finalize(),
                inputFinished,
                outputFinished,
                limitFinished
            ]);
            archive_assertActive(signal);
            return bytes;
        } finally{
            signal?.removeEventListener('abort', abort);
            input.destroy();
            limit.destroy();
            output.destroy();
            archive.destroy();
            await Promise.allSettled([
                inputFinished,
                outputFinished,
                limitFinished
            ]);
        }
    }
    async createWorkDirectory() {
        return await (0,promises_.mkdtemp)((0,external_node_path_.join)((0,external_node_os_namespaceObject.tmpdir)(), `${FILE_LOG_ARCHIVE_DIRECTORY_PREFIX}${process.pid}-`));
    }
    createArchiveOutput(path) {
        return (0,external_node_fs_namespaceObject.createWriteStream)(path, {
            flags: 'wx',
            mode: 384
        });
    }
    async removeDirectory(path) {
        await (0,promises_.rm)(path, {
            force: true,
            recursive: true,
            maxRetries: 3,
            retryDelay: 50
        });
    }
}
__decorate([
    postConstruct(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FileLogArchive.prototype, "cleanupStaleDirectories", null);
FileLogArchive = __decorate([
    injectable()
], FileLogArchive);

;

export { archive_assertActive, FileLogArchive };
