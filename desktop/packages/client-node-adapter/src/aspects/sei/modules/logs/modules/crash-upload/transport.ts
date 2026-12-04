import { CrashUploadFailure } from './type';
import { promises_ } from '../../../preferences/modules/runtime/index';
import { nativeArtifactMaximum } from './native-artifact';
import { isWindowsFullDumpFile } from './native-artifact';
import { isWindowsMinidump } from './native-minidump';
import { createNativeDumpCompressor } from './native-compression';
import { NATIVE_DUMP_RESTORE_SCRIPT } from './native-restore';
import { NATIVE_FULL_DUMP_MAX_ARCHIVE_BYTES } from './consts';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { assertTemporaryLogCapacity } from '../temporary-files/index';
import { LogQueryWorker } from '../query-worker/index';
import { protectTemporaryLogPath } from '../temporary-files/index';
import { cleanupTemporaryLogs } from '../temporary-files/index';
import { FileLogUploadFileProvider } from '../file/modules/uploader/modules/upload-file-provider/index';
import { createClient } from '../../../../../../../../api-client/src/generated/client/client.gen';
import { postV1ClientLogs } from '../../../../../../../../api-client/src/generated/sdk.gen';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_stream_ from 'node:stream';
import { ZipArchive } from 'archiver';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_stream_promises_namespaceObject from 'node:stream/promises';




















const MAX_SOURCE_BYTES = 50000000;
const MAX_LAUNCH_SOURCE_BYTES = 64 * 1024;
const MAX_ARCHIVE_BYTES = MAX_SOURCE_BYTES + 64 * 1024;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const nativeMetadata = (record)=>({
        artifact_kind: record.artifactKind,
        diagnostic_upload_id: record.id,
        launch_attempt_id: record.launchAttemptId,
        app_version: record.appVersion,
        environment: record.environment,
        platform: record.platform,
        captured_at: record.createdAt,
        source_bytes: record.sourceBytes,
        ...record.sourceSha256 === undefined ? {} : {
            source_sha256: record.sourceSha256
        },
        ...record.captureDurationMs === undefined ? {} : {
            capture_duration_ms: record.captureDurationMs
        },
        ...record.captureReason === undefined ? {} : {
            capture_reason: record.captureReason
        }
    });
const assertActive = (signal)=>{
    if (signal.aborted) {
        throw new CrashUploadFailure('upload', 'cancelled');
    }
};
const openRegularFile = async (path, maximum, reason)=>{
    const before = await (0,promises_.lstat)(path);
    if (!before.isFile() || before.isSymbolicLink() || before.size <= 0 || before.size > maximum) {
        throw new CrashUploadFailure('archive', reason);
    }
    const file = await (0,promises_.open)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
    try {
        const actual = await file.stat();
        if (!actual.isFile() || actual.dev !== before.dev || actual.ino !== before.ino) {
            throw new CrashUploadFailure('archive', reason);
        }
        return file;
    } catch (error) {
        await file.close();
        throw error;
    }
};
const removeTemporaryFile = async (path)=>{
    try {
        await (0,promises_.rm)(path, {
            force: true,
            recursive: true,
            maxRetries: 3,
            retryDelay: 50
        });
    } catch  {
    // Queue retention can clean a stale temporary file; keep the original outcome.
    }
};
const existingArchive = async (path, maximum = MAX_ARCHIVE_BYTES)=>{
    try {
        await (0,promises_.lstat)(path);
    } catch (error) {
        if (error !== null && typeof error === 'object' && Object.getOwnPropertyDescriptor(error, 'code')?.value === 'ENOENT') {
            return false;
        }
        throw error;
    }
    const file = await openRegularFile(path, maximum, 'invalid_archive');
    try {
        const signature = Buffer.alloc(4);
        const { bytesRead } = await file.read(signature, 0, signature.length, 0);
        if (bytesRead !== 4 || !signature.equals(Buffer.from([
            0x50,
            0x4b,
            0x03,
            0x04
        ]))) {
            throw new CrashUploadFailure('archive', 'invalid_archive');
        }
    } finally{
        await file.close();
    }
    return true;
};
/** Stream large private evidence; never allocate a Full process image in Electron Main. */ const writeNativeFileArchive = async (path, sourcePath, record, maximum, signal)=>{
    const file = await openRegularFile(sourcePath, nativeArtifactMaximum(record.artifactKind), 'invalid_source');
    try {
        const actual = await file.stat();
        if (actual.size !== record.sourceBytes || record.artifactKind === 'windows_native_full_dump' && !isWindowsFullDumpFile(file.fd, actual.size)) {
            throw new CrashUploadFailure('archive', 'invalid_source');
        }
        if (record.artifactKind === 'windows_native_minidump') {
            const bytes = Buffer.alloc(actual.size);
            let offset = 0;
            while(offset < bytes.length){
                const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
                if (bytesRead === 0) {
                    throw new CrashUploadFailure('archive', 'invalid_source');
                }
                offset += bytesRead;
            }
            if (!isWindowsMinidump(bytes)) {
                throw new CrashUploadFailure('archive', 'invalid_source');
            }
        }
    } catch (error) {
        await file.close();
        throw error;
    }
    const dump = record.artifactKind !== 'windows_native_fatal_stderr';
    const preset = record.payloadCompressionPreset ?? (/* inlined export .NATIVE_DUMP_XZ_PRESET */8);
    const compressionStarted = performance.now();
    let compressor;
    try {
        assertActive(signal);
        compressor = dump ? await createNativeDumpCompressor(preset) : undefined;
    } catch (error) {
        await file.close();
        throw error;
    }
    const source = external_node_stream_.Readable.from(async function*() {
        let offset = 0;
        while(offset < record.sourceBytes){
            const bytes = Buffer.alloc(Math.min(1024 * 1024, record.sourceBytes - offset));
            const { bytesRead } = await file.read(bytes, 0, bytes.length, offset);
            if (bytesRead === 0) {
                throw new CrashUploadFailure('archive', 'invalid_source');
            }
            offset += bytesRead;
            yield bytes.subarray(0, bytesRead);
        }
    }());
    const output = (0,external_node_fs_namespaceObject.createWriteStream)(path, {
        flags: 'wx',
        mode: 384
    });
    const archive = new ZipArchive(dump ? {
        store: true
    } : {
        zlib: {
            level: 6
        }
    });
    const hash = (0,external_node_crypto_.createHash)('sha256');
    let sourceBytes = 0;
    let archiveBytes = 0;
    let payloadBytes = 0;
    let compressionTimedOut = false;
    const hashSource = new external_node_stream_.Transform({
        transform (chunk, _encoding, callback) {
            sourceBytes += chunk.length;
            hash.update(chunk);
            callback(null, chunk);
        }
    });
    const measurePayload = new external_node_stream_.Transform({
        transform (chunk, _encoding, callback) {
            payloadBytes += chunk.length;
            callback(null, chunk);
        }
    });
    const limitArchive = new external_node_stream_.Transform({
        transform (chunk, _encoding, callback) {
            archiveBytes += chunk.length;
            if (archiveBytes > maximum) {
                callback(new CrashUploadFailure('archive', 'archive_too_large'));
                return;
            }
            callback(null, chunk);
        }
    });
    const abort = ()=>{
        archive.destroy(compressionTimedOut ? new CrashUploadFailure('archive', 'compression_timeout') : new CrashUploadFailure('upload', 'cancelled'));
    };
    const timer = dump ? setTimeout(()=>{
        compressionTimedOut = true;
        abort();
    }, Math.max(0, (/* inlined export .NATIVE_DUMP_COMPRESSION_TIMEOUT_MS */600000) - (performance.now() - compressionStarted))) : undefined;
    signal.addEventListener('abort', abort, {
        once: true
    });
    try {
        const sourceFinished = compressor ? (0,external_node_stream_promises_namespaceObject.pipeline)(source, hashSource, compressor, measurePayload) : (0,external_node_stream_promises_namespaceObject.pipeline)(source, hashSource, measurePayload);
        const outputFinished = (0,external_node_stream_promises_namespaceObject.pipeline)(archive, limitArchive, output);
        const restoredName = record.artifactKind === 'windows_native_full_dump' ? 'native-full.dmp' : 'native.dmp';
        const payloadName = dump ? `${restoredName}.xz` : 'fatal-stderr.txt';
        try {
            archive.append(measurePayload, {
                name: payloadName
            });
            assertActive(signal);
            const finishArchive = async ()=>{
                await sourceFinished;
                clearTimeout(timer);
                const sourceSha256 = hash.digest('hex');
                if (sourceBytes !== record.sourceBytes || record.sourceSha256 !== undefined && sourceSha256 !== record.sourceSha256) {
                    throw new CrashUploadFailure('archive', 'invalid_source');
                }
                archive.append(JSON.stringify({
                    ...nativeMetadata(record),
                    source_sha256: sourceSha256,
                    ...dump ? {
                        payload_compression: 'xz',
                        payload_compression_preset: preset,
                        payload_filename: payloadName,
                        payload_bytes: payloadBytes,
                        restored_filename: restoredName,
                        compression_duration_ms: Math.round(performance.now() - compressionStarted),
                        restore_command: 'python restore.py'
                    } : {}
                }), {
                    name: 'metadata.json'
                });
                if (dump) {
                    archive.append(NATIVE_DUMP_RESTORE_SCRIPT, {
                        name: 'restore.py'
                    });
                }
                await archive.finalize();
            };
            await Promise.all([
                finishArchive(),
                outputFinished
            ]);
        } catch (error) {
            archive.destroy();
            source.destroy();
            hashSource.destroy();
            compressor?.destroy();
            measurePayload.destroy();
            await Promise.allSettled([
                sourceFinished,
                outputFinished
            ]);
            throw archiveBytes > maximum ? new CrashUploadFailure('archive', 'archive_too_large') : compressionTimedOut ? new CrashUploadFailure('archive', 'compression_timeout') : error;
        }
        const committed = await (0,promises_.open)(path, 'r+');
        try {
            await committed.sync();
        } finally{
            await committed.close();
        }
    } finally{
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        source.destroy();
        output.destroy();
        archive.destroy();
        compressor?.destroy();
        measurePayload.destroy();
        await file.close();
    }
};
const prepareArchive = async ({ record, sourcePath, archivePath, signal })=>{
    const native = record.trigger === 'native_crash';
    const maximum = native ? nativeArtifactMaximum(record.artifactKind) : record.trigger === 'windows_launch_evidence' ? (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_BYTES */32768) : record.trigger === 'launch_crash' ? MAX_LAUNCH_SOURCE_BYTES : MAX_SOURCE_BYTES;
    const archiveMaximum = record.artifactKind === 'windows_native_full_dump' ? NATIVE_FULL_DUMP_MAX_ARCHIVE_BYTES : native ? maximum + 64 * 1024 : MAX_ARCHIVE_BYTES;
    if (!Number.isSafeInteger(record.sourceBytes) || record.sourceBytes <= 0 || record.sourceBytes > maximum || native && (record.platform !== base_ClientRuntimePlatform.Windows || ![
        'windows_native_minidump',
        'windows_native_full_dump',
        'windows_native_fatal_stderr'
    ].includes(record.artifactKind ?? '') || record.artifactKind !== 'windows_native_minidump' && !/^[0-9a-f]{64}$/u.test(record.sourceSha256 ?? '') || typeof record.launchAttemptId !== 'string' || !UUID_PATTERN.test(record.launchAttemptId))) {
        throw new CrashUploadFailure('archive', 'invalid_source');
    }
    if (await existingArchive(archivePath, archiveMaximum)) {
        return;
    }
    if (native) {
        const temporaryPath = `${archivePath}.${(0,external_node_crypto_.randomUUID)()}.tmp`;
        try {
            assertActive(signal);
            await writeNativeFileArchive(temporaryPath, sourcePath, record, archiveMaximum, signal);
            assertActive(signal);
            if (!await existingArchive(archivePath, archiveMaximum)) {
                await (0,promises_.rename)(temporaryPath, archivePath);
            }
        } finally{
            await removeTemporaryFile(temporaryPath);
        }
        return;
    }
    const source = await openRegularFile(sourcePath, maximum, 'invalid_source');
    try {
        if ((await source.stat()).size !== record.sourceBytes) {
            throw new CrashUploadFailure('archive', 'invalid_source');
        }
    } finally{
        await source.close();
    }
    assertTemporaryLogCapacity('archive');
    const worker = new LogQueryWorker({
        filePath: sourcePath
    });
    const result = await worker.run({
        operation: 'zip',
        maximumBytes: maximum
    }, signal);
    const archiveTemporaryPath = `${archivePath}.${(0,external_node_crypto_.randomUUID)()}.tmp`;
    const releaseTemporary = protectTemporaryLogPath(archiveTemporaryPath);
    try {
        const archive = result.archives[0];
        if (!archive || result.archives.length !== 1 || record.sourceSha256 !== undefined && result.sourceSha256 !== record.sourceSha256) {
            throw new CrashUploadFailure('archive', 'invalid_source');
        }
        assertActive(signal);
        await (0,promises_.copyFile)(archive.path, archiveTemporaryPath, external_node_fs_namespaceObject.constants.COPYFILE_EXCL);
        const committed = await (0,promises_.open)(archiveTemporaryPath, 'r+');
        try {
            await committed.sync();
        } finally{
            await committed.close();
        }
        if (!await existingArchive(archivePath)) {
            await (0,promises_.rename)(archiveTemporaryPath, archivePath);
        }
    } finally{
        try {
            await result.remove();
        } catch  {
        // Cleanup must not replace the durable archive or the original failure.
        }
        await removeTemporaryFile(archiveTemporaryPath);
        releaseTemporary();
        cleanupTemporaryLogs(true);
    }
};
/** One attempt, no account/Native access. The queue owns persistence, retry and deletion. */ const uploadCrashArchive = async (args)=>{
    const { record, archivePath, apiBaseUrl, signal } = args;
    assertActive(signal);
    if (!UUID_PATTERN.test(record.id)) {
        throw new CrashUploadFailure('archive', 'invalid_source');
    }
    try {
        await prepareArchive(args);
    } catch (cause) {
        if (cause instanceof CrashUploadFailure) {
            throw cause;
        }
        throw new CrashUploadFailure('archive', 'archive_failed', {
            cause
        });
    }
    assertActive(signal);
    const fileName = record.trigger === 'native_crash' ? `today-native-${record.artifactKind === 'windows_native_full_dump' ? 'full-dump' : record.artifactKind === 'windows_native_fatal_stderr' ? 'fatal-stderr' : 'minidump'}-${record.id}.zip` : `today-crash-${record.id}.zip`;
    let archive;
    let result;
    try {
        archive = await new FileLogUploadFileProvider().create(archivePath, fileName, ()=>{});
    } catch (cause) {
        throw new CrashUploadFailure('archive', 'archive_failed', {
            cause
        });
    }
    try {
        const trafficLane = args.trafficLane?.trim() || undefined;
        const client = createClient({
            baseUrl: apiBaseUrl,
            headers: {
                'X-App-Version': record.appVersion,
                'X-Client-Platform': `${record.platform}-client`,
                'X-Device-Id': `diagnostic-upload:${record.id}`,
                ...trafficLane ? {
                    'X-Traffic-Lane': trafficLane
                } : {}
            },
            credentials: 'omit',
            redirect: 'error'
        });
        const metadata = JSON.stringify({
            identity_source: 'diagnostic_upload',
            diagnostic_upload_id: record.id,
            app_version: record.appVersion,
            batch_id: record.id,
            chunk_count: 1,
            chunk_index: 0,
            chunk_source_bytes: String(record.sourceBytes),
            environment: record.environment,
            original_filename: fileName,
            platform: record.platform,
            screen: 'desktop_logs',
            severity: record.trigger === 'windows_launch_evidence' ? 'warning' : 'error',
            source_bytes: String(record.sourceBytes),
            trigger: record.trigger,
            ...record.diagnosticReportId ? {
                diagnostic_report_id: record.diagnosticReportId,
                diagnostic_revision: record.diagnosticRevision,
                captured_at: record.createdAt
            } : {},
            ...record.artifactKind === undefined ? {} : {
                artifact_kind: record.artifactKind
            },
            ...record.trigger === 'native_crash' ? {
                captured_at: record.createdAt
            } : {},
            ...record.sourceSha256 === undefined ? {} : {
                source_sha256: record.sourceSha256
            },
            archive_bytes: archive.size,
            ...record.payloadCompression === undefined ? {} : {
                payload_compression: record.payloadCompression,
                payload_compression_preset: record.payloadCompressionPreset
            },
            ...record.captureDurationMs === undefined ? {} : {
                capture_duration_ms: record.captureDurationMs
            },
            ...record.captureReason === undefined ? {} : {
                capture_reason: record.captureReason
            },
            ...record.launchAttemptId ? {
                launch_attempt_id: record.launchAttemptId
            } : {},
            ...record.crashReportId ? {
                crash_report_id: record.crashReportId
            } : {}
        });
        assertActive(signal);
        args.onUploadStart?.();
        result = await postV1ClientLogs({
            body: {
                archive,
                metadata
            },
            client,
            signal
        });
    } catch (cause) {
        throw new CrashUploadFailure('upload', signal.aborted ? 'cancelled' : 'network_error', {
            cause
        });
    }
    const status = result.response?.status;
    if (result.response === undefined) {
        assertActive(signal);
        throw new CrashUploadFailure('upload', 'network_error', {
            cause: 'error' in result ? result.error : undefined
        });
    }
    if (status !== 201) {
        assertActive(signal);
        throw new CrashUploadFailure('response', status !== undefined && status >= 400 ? 'http_error' : 'invalid_response', {
            ...status === undefined ? {} : {
                httpStatus: status
            }
        });
    }
    const data = result.data;
    const uploadId = data && typeof data === 'object' ? Object.getOwnPropertyDescriptor(data, 'uploadId')?.value : undefined;
    const legacyId = data && typeof data === 'object' ? Object.getOwnPropertyDescriptor(data, 'id')?.value : undefined;
    const id = uploadId === undefined ? legacyId : uploadId;
    if (typeof id !== 'string' || id.length !== 36 || !UUID_PATTERN.test(id)) {
        assertActive(signal);
        throw new CrashUploadFailure('response', 'invalid_response', {
            httpStatus: status
        });
    }
    // A valid server receipt wins a simultaneous deadline; the queue must persist it so the
    // next launch retries correlation instead of discarding an acknowledged upload.
    return id;
};

;

export { MAX_SOURCE_BYTES, MAX_LAUNCH_SOURCE_BYTES, MAX_ARCHIVE_BYTES, UUID_PATTERN, nativeMetadata, assertActive, openRegularFile, removeTemporaryFile, existingArchive, writeNativeFileArchive, prepareArchive, uploadCrashArchive };
