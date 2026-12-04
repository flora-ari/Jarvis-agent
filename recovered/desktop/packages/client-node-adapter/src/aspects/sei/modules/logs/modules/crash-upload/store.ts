import { CRASH_UPLOAD_UUID } from './consts';
import { serializeDiagnosticEntries } from '../file-store/utils';
import { openNativeArtifact } from './native-artifact';
import { nativeArtifactMaximum } from './native-artifact';
import { readWindowsLaunchEvidenceSource } from '../windows-launch-evidence/utils';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { CRASH_UPLOAD_MAX_AGE_MS } from './consts';
import { LOCAL_LOG_COLLECTION_AGE_MS } from '../collection-policy/index';
import { CRASH_UPLOAD_MAX_SOURCE_BYTES } from './consts';
import { isWindowsMinidump } from './native-minidump';
import { base_RuntimeEnvironment } from '../../../../../../../../platform-interface/contract/base';
import { CRASH_REPORT_ID } from './consts';
import { CrashQueueFailure } from './queue-type';
import { assertTemporaryLogCapacity } from '../temporary-files/index';
import { nativeArtifactSourceName } from './native-artifact';
import { copyNativeArtifact } from './native-artifact';
import { isWindowsFullDumpFile } from './native-artifact';
import { WINDOWS_LAUNCH_EVIDENCE_REVISIONS } from '../windows-launch-evidence/consts';
import { crashUploadFailureDiagnostic } from './diagnostics';
import { NATIVE_FULL_DUMP_MAX_ARCHIVE_BYTES } from './consts';
import { NATIVE_FULL_DUMP_QUEUE_MAX_BYTES } from './consts';
import { registerTemporaryLogQueue } from '../temporary-files/index';
import { cleanupTemporaryLogs } from '../temporary-files/index';
import * as external_node_util_ from 'node:util';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_fs_namespaceObject from 'node:fs';


















const receiptPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const isLaunchSource = (source, launchAttemptId)=>{
    if (launchAttemptId === undefined || launchAttemptId.length !== 36 || !CRASH_UPLOAD_UUID.test(launchAttemptId)) {
        return false;
    }
    try {
        const entries = source.trim().split('\n').map((line)=>JSON.parse(line));
        const normalized = serializeDiagnosticEntries(entries);
        // Producers already sanitize payloads. Revalidate the anonymous envelope without expanding
        // that payload contract or silently stripping identity from a modified persisted source.
        return normalized !== undefined && normalized.length > 0 && entries.every((entry)=>entry.payload?.launch_attempt_id === launchAttemptId) && (0,external_node_util_.isDeepStrictEqual)(entries, normalized.trim().split('\n').map((line)=>JSON.parse(line)));
    } catch  {
        return false;
    }
};
/** Private, bounded outbox. Only trusted configuration determines filesystem or HTTP routing. */ class CrashUploadStore {
    constructor(config){
        this.config = config;
        const root = (0,external_node_path_.join)((0,external_node_path_.dirname)(config.filePath), 'crash-upload-queue');
        const region = (0,external_node_path_.join)(root, config.region);
        this.directory = (0,external_node_path_.join)(region, config.platform);
        this.ownedDirectories = [
            root,
            region,
            this.directory
        ];
    }
    enqueue(input) {
        const source = 'sourceFile' in input ? openNativeArtifact(input.sourceFile.sourceDirectory, input.sourceFile.fileName, input.artifactKind) : undefined;
        try {
            return this.enqueueSource(input, source);
        } finally{
            source?.close();
        }
    }
    enqueueSource(input, source) {
        const native = input.trigger === 'native_crash';
        const evidence = input.trigger === 'windows_launch_evidence';
        const fileArtifact = 'sourceFile' in input;
        const snapshot = 'source' in input && typeof input.source === 'object' && !Buffer.isBuffer(input.source) ? input.source : undefined;
        const sourceBytes = source?.size ?? snapshot?.byteLength ?? ('source' in input && (typeof input.source === 'string' || Buffer.isBuffer(input.source)) ? Buffer.byteLength(input.source) : 0);
        const fatalStderr = native && input.artifactKind === 'windows_native_fatal_stderr';
        const capturedAt = fatalStderr ? input.capturedAt ?? source?.modifiedAt : undefined;
        const now = Date.now();
        const oversizedFull = native && input.artifactKind === 'windows_native_full_dump' && sourceBytes > nativeArtifactMaximum(input.artifactKind);
        const evidenceEntry = evidence ? readWindowsLaunchEvidenceSource(input.source) : undefined;
        if (evidence && (this.config.platform !== base_ClientRuntimePlatform.Windows || !evidenceEntry || evidenceEntry.payload?.diagnostic_report_id !== input.diagnosticReportId || evidenceEntry.payload?.revision !== input.diagnosticRevision || evidenceEntry.payload?.launch_attempt_id !== input.launchAttemptId || evidenceEntry.time !== input.capturedAt || evidenceEntry.app_version !== input.appVersion || evidenceEntry.runtime_environment !== input.environment || input.capturedAt < now - CRASH_UPLOAD_MAX_AGE_MS || input.capturedAt > now + 300000) || fatalStderr && (capturedAt === undefined || !Number.isFinite(capturedAt) || capturedAt < now - LOCAL_LOG_COLLECTION_AGE_MS || capturedAt >= now + 1) || !Number.isSafeInteger(sourceBytes) || sourceBytes <= 0 || !oversizedFull && sourceBytes > (native ? nativeArtifactMaximum(input.artifactKind) : CRASH_UPLOAD_MAX_SOURCE_BYTES) || native && (this.config.platform !== base_ClientRuntimePlatform.Windows || (fileArtifact ? source === undefined : input.artifactKind !== 'windows_native_minidump' || !Buffer.isBuffer(input.source) || !isWindowsMinidump(input.source)) || input.launchAttemptId === undefined || !Object.values(base_RuntimeEnvironment).includes(input.environment) || input.appVersion !== undefined && (typeof input.appVersion !== 'string' || input.appVersion.length === 0 || input.appVersion.length > 128 || /[^0-9A-Za-z.+-]/u.test(input.appVersion)) || input.capturedAt !== undefined && (!Number.isSafeInteger(input.capturedAt) || input.capturedAt < Date.now() - CRASH_UPLOAD_MAX_AGE_MS || input.capturedAt > Date.now() + 300000)) || !native && typeof input.source !== 'string' && !snapshot || native && (input.captureDurationMs !== undefined && (!Number.isSafeInteger(input.captureDurationMs) || input.captureDurationMs < 0 || input.captureDurationMs > (input.artifactKind === 'windows_native_fatal_stderr' ? 30000 : 10000)) || input.captureReason !== undefined && ![
            'clr_fatal',
            'second_chance_exception',
            'clr_failfast_debug_string',
            'clr_fatal_exit',
            'managed_fatal_catch',
            'native_launch_failure',
            'startup_stdout_closed',
            'startup_nonzero_exit'
        ].includes(input.captureReason)) || input.trigger === 'launch_crash' && sourceBytes > (/* inlined export .FILE_LOG_DIAGNOSTIC_MAX_BYTES */65536) || input.trigger === 'launch_crash' && (typeof input.source !== 'string' || !isLaunchSource(input.source, input.launchAttemptId)) || input.launchAttemptId !== undefined && (typeof input.launchAttemptId !== 'string' || input.launchAttemptId.length !== 36 || !CRASH_UPLOAD_UUID.test(input.launchAttemptId)) || input.crashReportId !== undefined && (typeof input.crashReportId !== 'string' || input.crashReportId.length !== 32 || !CRASH_REPORT_ID.test(input.crashReportId))) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        try {
            this.prepare();
            const records = this.list();
            const existing = records.find((record)=>record.trigger === input.trigger && (!native || record.artifactKind === input.artifactKind) && record.environment === input.environment && (evidence ? record.diagnosticReportId === input.diagnosticReportId && record.diagnosticRevision === input.diagnosticRevision : input.launchAttemptId !== undefined && record.launchAttemptId === input.launchAttemptId || input.crashReportId !== undefined && record.crashReportId === input.crashReportId));
            if (existing) {
                return existing;
            }
            if (!native) assertTemporaryLogCapacity('text', sourceBytes);
            if (records.length >= (/* inlined export .CRASH_UPLOAD_MAX_RECORDS */16) || evidence && records.filter((record)=>record.trigger === 'windows_launch_evidence').length >= (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_RECORDS */4) || native && input.artifactKind !== 'windows_native_full_dump' && records.filter((record)=>record.artifactKind === input.artifactKind).length >= (input.artifactKind === 'windows_native_fatal_stderr' ? (/* inlined export .NATIVE_FATAL_STDERR_MAX_RECORDS */4) : (/* inlined export .NATIVE_MINIDUMP_MAX_RECORDS */4))) {
                throw new CrashQueueFailure('queue', 'capacity');
            }
            if (native && input.artifactKind === 'windows_native_full_dump') {
                this.reserveFullPayload(records, oversizedFull ? 0 : sourceBytes);
            }
            const id = (0,external_node_crypto_.randomUUID)();
            let record = {
                version: 1,
                id,
                trigger: input.trigger,
                createdAt: native || evidence ? input.capturedAt ?? Date.now() : Date.now(),
                environment: input.environment,
                platform: this.config.platform,
                appVersion: native || evidence ? input.appVersion ?? this.config.appVersion : this.config.appVersion,
                region: this.config.region,
                sourceBytes,
                attempts: 0,
                ...native ? {
                    artifactKind: input.artifactKind
                } : {},
                ...evidence ? {
                    diagnosticReportId: input.diagnosticReportId,
                    diagnosticRevision: input.diagnosticRevision
                } : {},
                ...oversizedFull ? {
                    terminalFailure: 'source_too_large'
                } : {},
                ...native && !oversizedFull && input.artifactKind !== 'windows_native_fatal_stderr' ? {
                    payloadCompression: 'xz',
                    payloadCompressionPreset: (/* inlined export .NATIVE_DUMP_XZ_PRESET */8)
                } : {},
                ...native && input.captureDurationMs !== undefined ? {
                    captureDurationMs: input.captureDurationMs
                } : {},
                ...native && input.captureReason !== undefined ? {
                    captureReason: input.captureReason
                } : {},
                ...input.launchAttemptId === undefined ? {} : {
                    launchAttemptId: input.launchAttemptId
                },
                ...input.crashReportId === undefined ? {} : {
                    crashReportId: input.crashReportId
                }
            };
            const temporary = (0,external_node_path_.join)(this.directory, `${id}.tmp`);
            (0,external_node_fs_namespaceObject.mkdirSync)(temporary, {
                mode: 448
            });
            try {
                const sourcePath = (0,external_node_path_.join)(temporary, native ? nativeArtifactSourceName(input.artifactKind) : 'source.ndjson');
                if (source && !oversizedFull) {
                    const sourceSha256 = copyNativeArtifact(source, sourcePath);
                    if (native && input.artifactKind === 'windows_native_full_dump') {
                        const copied = (0,external_node_fs_namespaceObject.openSync)(sourcePath, 'r');
                        try {
                            if (!isWindowsFullDumpFile(copied, sourceBytes)) {
                                throw new CrashQueueFailure('snapshot', 'invalid_source');
                            }
                        } finally{
                            (0,external_node_fs_namespaceObject.closeSync)(copied);
                        }
                    }
                    record = {
                        ...record,
                        sourceSha256
                    };
                } else if (snapshot) {
                    this.takeSnapshot(snapshot, sourcePath);
                    record = {
                        ...record,
                        sourceSha256: snapshot.sha256
                    };
                } else if ('source' in input && (typeof input.source === 'string' || Buffer.isBuffer(input.source))) {
                    this.writeDurable(sourcePath, input.source);
                    if (native || evidence) {
                        record = {
                            ...record,
                            sourceSha256: (0,external_node_crypto_.createHash)('sha256').update(input.source).digest('hex')
                        };
                    }
                }
                this.writeDurable((0,external_node_path_.join)(temporary, 'record.json'), JSON.stringify(record));
                this.syncDirectory(temporary);
                (0,external_node_fs_namespaceObject.renameSync)(temporary, this.path(id));
                this.syncDirectory(this.directory);
            } finally{
                (0,external_node_fs_namespaceObject.rmSync)(temporary, {
                    recursive: true,
                    force: true
                });
            }
            return record;
        } catch (error) {
            if (error instanceof CrashQueueFailure) {
                throw error;
            }
            throw new CrashQueueFailure('queue', 'storage_failed', error);
        }
    }
    takeSnapshot(snapshot, destination) {
        const name = (0,external_node_path_.basename)(snapshot.path);
        if (!(0,external_node_path_.isAbsolute)(snapshot.path) || (0,external_node_path_.dirname)(snapshot.path) !== (0,external_node_path_.dirname)(this.config.filePath) || !name.startsWith(`${(0,external_node_path_.basename)(this.config.filePath)}.`) || !name.endsWith('.upload.ndjson') || !/^[0-9a-f]{64}$/u.test(snapshot.sha256)) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        const before = (0,external_node_fs_namespaceObject.lstatSync)(snapshot.path);
        if (!before.isFile() || before.isSymbolicLink() || before.size !== snapshot.byteLength) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        // The worker fsyncs this immutable source on the same volume as the outbox.
        (0,external_node_fs_namespaceObject.renameSync)(snapshot.path, destination);
    }
    list() {
        this.prepare();
        const records = [];
        for (const name of (0,external_node_fs_namespaceObject.readdirSync)(this.directory)){
            if (name.length !== 36 || !CRASH_UPLOAD_UUID.test(name)) {
                // Incomplete atomic writes never become upload candidates.
                if (/^[0-9a-f-]{36}\.tmp$/u.test(name)) {
                    const path = (0,external_node_path_.join)(this.directory, name);
                    if ((0,external_node_fs_namespaceObject.lstatSync)(path).mtimeMs < Date.now() - CRASH_UPLOAD_MAX_AGE_MS) {
                        (0,external_node_fs_namespaceObject.rmSync)(path, {
                            recursive: true,
                            force: true
                        });
                    }
                }
                continue;
            }
            const record = this.read(name);
            if (record && record.createdAt >= Date.now() - CRASH_UPLOAD_MAX_AGE_MS) {
                records.push(record);
            } else {
                // Invalid/expired entries are never sent and cannot permanently fill the bounded outbox.
                this.remove(name);
            }
        }
        return records.sort((left, right)=>left.createdAt - right.createdAt);
    }
    read(id, observeFailure) {
        let stage = 'owned_directories';
        const reject = (reason, systemCode)=>{
            try {
                observeFailure?.({
                    stage,
                    reason,
                    ...systemCode === undefined ? {} : {
                        systemCode
                    }
                });
            } catch  {
            // Optional observations cannot change validation or make a rejected record usable.
            }
            return undefined;
        };
        try {
            this.assertOwnedDirectories();
            stage = 'record_directory';
            const directory = this.path(id);
            const state = (0,external_node_fs_namespaceObject.lstatSync)(directory);
            if (!state.isDirectory() || state.isSymbolicLink()) {
                return reject('unsafe_type');
            }
            stage = 'record_metadata';
            const path = (0,external_node_path_.join)(directory, 'record.json');
            const file = (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (!file.isFile() || file.isSymbolicLink()) {
                return reject('unsafe_type');
            }
            if (file.size > 8192) {
                return reject('metadata_too_large');
            }
            const contents = (0,external_node_fs_namespaceObject.readFileSync)(path, 'utf8');
            let value;
            try {
                value = JSON.parse(contents);
            } catch  {
                return reject('invalid_json');
            }
            if (value === null || value.version !== 1 || value.id !== id || value.region !== this.config.region || value.platform !== this.config.platform || value.platform === base_ClientRuntimePlatform.Web || ![
                'launch_crash',
                'electron_crash',
                'web_crash',
                'native_crash',
                'windows_launch_evidence'
            ].includes(value.trigger) || (value.trigger === 'windows_launch_evidence' ? value.platform !== base_ClientRuntimePlatform.Windows || typeof value.diagnosticReportId !== 'string' || !CRASH_UPLOAD_UUID.test(value.diagnosticReportId) || !WINDOWS_LAUNCH_EVIDENCE_REVISIONS.includes(value.diagnosticRevision ?? '') || typeof value.sourceSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(value.sourceSha256) || value.sourceBytes > (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_BYTES */32768) : value.diagnosticReportId !== undefined || value.diagnosticRevision !== undefined) || (value.trigger === 'native_crash' ? value.platform !== base_ClientRuntimePlatform.Windows || ![
                'windows_native_minidump',
                'windows_native_full_dump',
                'windows_native_fatal_stderr'
            ].includes(value.artifactKind ?? '') || value.launchAttemptId === undefined : value.artifactKind !== undefined) || !Object.values(base_RuntimeEnvironment).includes(value.environment) || typeof value.appVersion !== 'string' || !/^[0-9A-Za-z.+-]{1,128}$/u.test(value.appVersion) || !Number.isSafeInteger(value.createdAt) || value.createdAt > Date.now() + 300000 || !Number.isSafeInteger(value.sourceBytes) || value.sourceBytes <= 0 || value.sourceBytes > (value.trigger === 'native_crash' ? nativeArtifactMaximum(value.artifactKind) : CRASH_UPLOAD_MAX_SOURCE_BYTES) && !(value.artifactKind === 'windows_native_full_dump' && value.terminalFailure === 'source_too_large') || value.artifactKind !== undefined && value.artifactKind !== 'windows_native_minidump' && value.terminalFailure !== 'source_too_large' && (typeof value.sourceSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(value.sourceSha256)) || value.sourceSha256 !== undefined && (typeof value.sourceSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(value.sourceSha256)) || value.terminalFailure !== undefined && !(value.terminalFailure === 'archive_too_large' && value.artifactKind === 'windows_native_full_dump' || value.terminalFailure === 'source_too_large' && value.artifactKind === 'windows_native_full_dump' && value.sourceBytes > nativeArtifactMaximum(value.artifactKind) || value.terminalFailure === 'compression_timeout' && [
                'windows_native_full_dump',
                'windows_native_minidump'
            ].includes(value.artifactKind ?? '')) || value.payloadCompression !== undefined && (value.payloadCompression !== 'xz' || ![
                'windows_native_minidump',
                'windows_native_full_dump'
            ].includes(value.artifactKind ?? '') || ![
                8,
                9
            ].includes(value.payloadCompressionPreset ?? 0)) || value.payloadCompression === undefined && value.payloadCompressionPreset !== undefined || value.uploadDurationMs !== undefined && (!Number.isSafeInteger(value.uploadDurationMs) || value.uploadDurationMs < 0 || value.uploadDurationMs > 300000) || value.captureDurationMs !== undefined && (!Number.isSafeInteger(value.captureDurationMs) || value.captureDurationMs < 0 || value.captureDurationMs > (value.artifactKind === 'windows_native_fatal_stderr' ? 30000 : 10000)) || value.captureReason !== undefined && ![
                'clr_fatal',
                'second_chance_exception',
                'clr_failfast_debug_string',
                'clr_fatal_exit',
                'managed_fatal_catch',
                'native_launch_failure',
                'startup_stdout_closed',
                'startup_nonzero_exit'
            ].includes(value.captureReason) || value.trigger === 'launch_crash' && value.sourceBytes > (/* inlined export .FILE_LOG_DIAGNOSTIC_MAX_BYTES */65536) || !Number.isSafeInteger(value.attempts) || value.attempts < 0 || value.attempts > 10000 || value.launchAttemptId !== undefined && (typeof value.launchAttemptId !== 'string' || value.launchAttemptId.length !== 36 || !CRASH_UPLOAD_UUID.test(value.launchAttemptId)) || value.crashReportId !== undefined && (typeof value.crashReportId !== 'string' || value.crashReportId.length !== 32 || !CRASH_REPORT_ID.test(value.crashReportId)) || value.receipt !== undefined && (typeof value.receipt !== 'string' || value.receipt.length !== 36 || !receiptPattern.test(value.receipt))) {
                return reject('invalid_metadata');
            }
            stage = 'launch_source';
            // Evidence is always revalidated, including receipt-only telemetry replay.
            if (value.trigger === 'windows_launch_evidence' && !this.readEvidenceEntry(value)) {
                return reject('invalid_source');
            }
            if (value.trigger === 'launch_crash' && !value.receipt && !this.hasArchive(directory) && !this.readLaunchSource(directory, value)) {
                return reject('invalid_source');
            }
            stage = 'native_source';
            if (value.trigger === 'native_crash' && !value.receipt && !value.terminalFailure && !this.hasArchive(directory) && !this.readNativeSource(directory, value)) {
                return reject('invalid_source');
            }
            // Project known fields; never trust a persisted endpoint, path, auth or arbitrary telemetry.
            return {
                version: 1,
                id: value.id,
                region: value.region,
                trigger: value.trigger,
                createdAt: value.createdAt,
                environment: value.environment,
                platform: value.platform,
                appVersion: value.appVersion,
                sourceBytes: value.sourceBytes,
                attempts: value.attempts,
                ...value.trigger === 'native_crash' ? {
                    artifactKind: value.artifactKind
                } : {},
                ...value.trigger === 'windows_launch_evidence' ? {
                    diagnosticReportId: value.diagnosticReportId,
                    diagnosticRevision: value.diagnosticRevision
                } : {},
                ...value.sourceSha256 === undefined ? {} : {
                    sourceSha256: value.sourceSha256
                },
                ...value.captureDurationMs === undefined ? {} : {
                    captureDurationMs: value.captureDurationMs
                },
                ...value.captureReason === undefined ? {} : {
                    captureReason: value.captureReason
                },
                ...value.terminalFailure === undefined ? {} : {
                    terminalFailure: value.terminalFailure
                },
                ...value.payloadCompression === undefined ? {} : {
                    payloadCompression: value.payloadCompression,
                    payloadCompressionPreset: value.payloadCompressionPreset
                },
                ...value.uploadDurationMs === undefined ? {} : {
                    uploadDurationMs: value.uploadDurationMs
                },
                ...value.launchAttemptId === undefined ? {} : {
                    launchAttemptId: value.launchAttemptId
                },
                ...value.crashReportId === undefined ? {} : {
                    crashReportId: value.crashReportId
                },
                ...value.receipt === undefined ? {} : {
                    receipt: value.receipt
                }
            };
        } catch (error) {
            const systemCode = crashUploadFailureDiagnostic(error).upload_system_code;
            return reject('read_failed', typeof systemCode === 'string' ? systemCode : undefined);
        }
    }
    save(record) {
        this.assertOwnedDirectories();
        const directory = this.path(record.id);
        const state = (0,external_node_fs_namespaceObject.lstatSync)(directory);
        if (!state.isDirectory() || state.isSymbolicLink()) {
            throw new CrashQueueFailure('queue', 'storage_failed');
        }
        const temporary = (0,external_node_path_.join)(directory, 'record.json.tmp');
        try {
            (0,external_node_fs_namespaceObject.rmSync)(temporary, {
                force: true
            });
            this.writeDurable(temporary, JSON.stringify(record));
            (0,external_node_fs_namespaceObject.renameSync)(temporary, (0,external_node_path_.join)(directory, 'record.json'));
            this.syncDirectory(directory);
        } catch (error) {
            throw new CrashQueueFailure('queue', 'storage_failed', error);
        }
        this.releaseRedundantFullPayload(record);
    }
    /** Only the immutable ZIP or receipt is needed after compression/upload; keep correlation metadata. */ releaseRedundantFullPayload(record) {
        if (record.artifactKind !== 'windows_native_full_dump') {
            return;
        }
        try {
            this.assertOwnedDirectories();
            const directory = this.path(record.id);
            this.assertDirectory(directory);
            if (record.receipt || record.terminalFailure || this.hasUsableFullArchive(directory)) {
                (0,external_node_fs_namespaceObject.rmSync)((0,external_node_path_.join)(directory, 'source.dmp'), {
                    force: true
                });
            }
            if (record.receipt || record.terminalFailure) {
                (0,external_node_fs_namespaceObject.rmSync)((0,external_node_path_.join)(directory, 'archive.zip'), {
                    force: true
                });
                this.removeFullArchivePartials(directory);
            }
        } catch  {
        // Optional reclamation cannot replace a persisted receipt/failure or change upload success.
        }
    }
    reserveFullPayload(records, sourceBytes) {
        const full = records.filter((record)=>record.artifactKind === 'windows_native_full_dump');
        for (const record of full){
            this.releaseRedundantFullPayload(record);
        }
        if (sourceBytes === 0) {
            // An oversized dump creates metadata only, so it must not consume a payload slot.
            return;
        }
        const pending = full.filter((record)=>!record.receipt && !record.terminalFailure);
        if (pending.length >= (/* inlined export .NATIVE_FULL_DUMP_MAX_RECORDS */4)) {
            throw new CrashQueueFailure('queue', 'capacity');
        }
        this.assertFullPayloadBudget(full, sourceBytes);
    }
    /** Called only after the serial Full writer owns this record, including restart replay. */ prepareFullUpload(record) {
        if (record.artifactKind !== 'windows_native_full_dump') {
            return;
        }
        this.assertOwnedDirectories();
        const directory = this.path(record.id);
        this.assertDirectory(directory);
        this.removeFullArchivePartials(directory);
        if (this.hasUsableFullArchive(directory)) {
            // Retrying an immutable ZIP creates no new archive and can free an already-full outbox.
            return;
        }
        this.assertFullPayloadBudget(this.list().filter((item)=>item.artifactKind === 'windows_native_full_dump'), 0);
    }
    removeFullArchivePartials(directory) {
        for (const name of (0,external_node_fs_namespaceObject.readdirSync)(directory)){
            const id = /^archive\.zip\.([0-9a-f-]{36})\.tmp$/u.exec(name)?.[1];
            if (id !== undefined && CRASH_UPLOAD_UUID.test(id)) {
                (0,external_node_fs_namespaceObject.rmSync)((0,external_node_path_.join)(directory, name), {
                    force: true
                });
            }
        }
    }
    assertFullPayloadBudget(full, sourceBytes) {
        const directories = full.map((record)=>this.path(record.id));
        // A crash during atomic enqueue can leave a source before record.json exists. It
        // is not replayable, but must still be charged; never delete a possible writer here.
        for (const name of (0,external_node_fs_namespaceObject.readdirSync)(this.directory)){
            const id = /^([0-9a-f-]{36})\.tmp$/u.exec(name)?.[1];
            if (id !== undefined && CRASH_UPLOAD_UUID.test(id)) {
                directories.push((0,external_node_path_.join)(this.directory, name));
            }
        }
        let bytes = sourceBytes + NATIVE_FULL_DUMP_MAX_ARCHIVE_BYTES;
        for (const directory of directories){
            this.assertDirectory(directory);
            for (const name of (0,external_node_fs_namespaceObject.readdirSync)(directory)){
                if (name === 'record.json' || name === 'record.json.tmp') {
                    continue;
                }
                const file = (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(directory, name));
                if (!file.isFile() || file.isSymbolicLink()) {
                    throw new CrashQueueFailure('queue', 'capacity');
                }
                bytes += file.size;
            }
        }
        // One serial Full encoder can create at most one additional bounded ZIP. Include
        // old crash-left partials in the disk charge, and never evict unacknowledged evidence.
        if (bytes > NATIVE_FULL_DUMP_QUEUE_MAX_BYTES) {
            throw new CrashQueueFailure('queue', 'capacity');
        }
    }
    hasUsableFullArchive(directory) {
        const path = (0,external_node_path_.join)(directory, 'archive.zip');
        let descriptor;
        try {
            const before = (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (!before.isFile() || before.isSymbolicLink() || before.size > NATIVE_FULL_DUMP_MAX_ARCHIVE_BYTES) {
                return false;
            }
            descriptor = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
            const opened = (0,external_node_fs_namespaceObject.fstatSync)(descriptor);
            const signature = Buffer.alloc(4);
            return opened.isFile() && opened.dev === before.dev && opened.ino === before.ino && opened.size <= NATIVE_FULL_DUMP_MAX_ARCHIVE_BYTES && (0,external_node_fs_namespaceObject.readSync)(descriptor, signature, 0, 4, 0) === 4 && signature.equals(Buffer.from([
                0x50,
                0x4b,
                0x03,
                0x04
            ]));
        } catch  {
            return false;
        } finally{
            if (descriptor !== undefined) {
                (0,external_node_fs_namespaceObject.closeSync)(descriptor);
            }
        }
    }
    path(id) {
        if (id.length !== 36 || !CRASH_UPLOAD_UUID.test(id)) {
            throw new CrashQueueFailure('queue', 'storage_failed');
        }
        return (0,external_node_path_.join)(this.directory, id);
    }
    remove(id) {
        this.assertOwnedDirectories();
        (0,external_node_fs_namespaceObject.rmSync)(this.path(id), {
            recursive: true,
            force: true
        });
    }
    prepare() {
        (0,external_node_fs_namespaceObject.mkdirSync)((0,external_node_path_.dirname)(this.ownedDirectories[0]), {
            recursive: true,
            mode: 448
        });
        for (const path of this.ownedDirectories){
            try {
                (0,external_node_fs_namespaceObject.mkdirSync)(path, {
                    mode: 448
                });
            } catch (error) {
                if (!(error instanceof Error) || !('code' in error) || error.code !== 'EEXIST') {
                    throw error;
                }
            }
            this.assertDirectory(path);
        }
        registerTemporaryLogQueue(this.directory);
        cleanupTemporaryLogs(true);
    }
    assertOwnedDirectories() {
        for (const path of this.ownedDirectories){
            this.assertDirectory(path);
        }
    }
    assertDirectory(path) {
        const state = (0,external_node_fs_namespaceObject.lstatSync)(path);
        if (!state.isDirectory() || state.isSymbolicLink()) {
            throw new CrashQueueFailure('queue', 'storage_failed');
        }
    }
    writeDurable(path, contents) {
        const file = (0,external_node_fs_namespaceObject.openSync)(path, 'wx', 384);
        try {
            (0,external_node_fs_namespaceObject.writeFileSync)(file, contents, 'utf8');
            (0,external_node_fs_namespaceObject.fsyncSync)(file);
        } finally{
            (0,external_node_fs_namespaceObject.closeSync)(file);
        }
    }
    readNativeSource(directory, record) {
        const path = (0,external_node_path_.join)(directory, nativeArtifactSourceName(record.artifactKind));
        const before = (0,external_node_fs_namespaceObject.lstatSync)(path);
        if (!before.isFile() || before.isSymbolicLink() || before.size !== record.sourceBytes) {
            return false;
        }
        const file = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
        try {
            const actual = (0,external_node_fs_namespaceObject.fstatSync)(file);
            if (!actual.isFile() || actual.dev !== before.dev || actual.ino !== before.ino) {
                return false;
            }
            if (record.artifactKind === 'windows_native_full_dump') {
                return isWindowsFullDumpFile(file, actual.size);
            }
            if (record.artifactKind === 'windows_native_fatal_stderr') {
                return actual.size > 0 && actual.size <= nativeArtifactMaximum(record.artifactKind);
            }
            const bytes = Buffer.alloc(record.sourceBytes + 1);
            let offset = 0;
            while(offset < bytes.length){
                const count = (0,external_node_fs_namespaceObject.readSync)(file, bytes, offset, bytes.length - offset, null);
                if (count === 0) {
                    break;
                }
                offset += count;
            }
            return offset === record.sourceBytes && isWindowsMinidump(bytes.subarray(0, offset));
        } finally{
            (0,external_node_fs_namespaceObject.closeSync)(file);
        }
    }
    hasArchive(directory) {
        try {
            // An existing ZIP is immutable retry evidence. Transport validates it; never rebuild it
            // or inspect a source that is no longer used, even when that source has disappeared.
            (0,external_node_fs_namespaceObject.lstatSync)((0,external_node_path_.join)(directory, 'archive.zip'));
            return true;
        } catch (error) {
            if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
                return false;
            }
            throw error;
        }
    }
    readEvidenceEntry(record) {
        if (record.trigger !== 'windows_launch_evidence') {
            return undefined;
        }
        try {
            this.assertOwnedDirectories();
            const directory = this.path(record.id);
            this.assertDirectory(directory);
            const path = (0,external_node_path_.join)(directory, 'source.ndjson');
            const before = (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (!before.isFile() || before.isSymbolicLink() || before.size > (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_BYTES */32768) || before.size !== record.sourceBytes) {
                return undefined;
            }
            const file = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
            try {
                const actual = (0,external_node_fs_namespaceObject.fstatSync)(file);
                if (!actual.isFile() || actual.dev !== before.dev || actual.ino !== before.ino) {
                    return undefined;
                }
                const buffer = Buffer.alloc((/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_BYTES */32768) + 1);
                let offset = 0;
                while(offset < buffer.length){
                    const count = (0,external_node_fs_namespaceObject.readSync)(file, buffer, offset, buffer.length - offset, null);
                    if (count === 0) {
                        break;
                    }
                    offset += count;
                }
                const entry = offset === record.sourceBytes && (0,external_node_crypto_.createHash)('sha256').update(buffer.subarray(0, offset)).digest('hex') === record.sourceSha256 ? readWindowsLaunchEvidenceSource(buffer.subarray(0, offset).toString('utf8')) : undefined;
                if (entry?.payload?.diagnostic_report_id !== record.diagnosticReportId || entry?.payload?.revision !== record.diagnosticRevision || entry?.payload?.launch_attempt_id !== record.launchAttemptId || entry?.app_version !== record.appVersion || entry?.runtime_environment !== record.environment || entry?.time !== record.createdAt) {
                    return undefined;
                }
                return entry;
            } finally{
                (0,external_node_fs_namespaceObject.closeSync)(file);
            }
        } catch  {
            return undefined;
        }
    }
    readLaunchSource(directory, record) {
        const path = (0,external_node_path_.join)(directory, 'source.ndjson');
        const before = (0,external_node_fs_namespaceObject.lstatSync)(path);
        if (!before.isFile() || before.isSymbolicLink() || before.size !== record.sourceBytes) {
            return false;
        }
        const file = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY | (external_node_fs_namespaceObject.constants.O_NOFOLLOW ?? 0));
        try {
            const actual = (0,external_node_fs_namespaceObject.fstatSync)(file);
            if (!actual.isFile() || actual.dev !== before.dev || actual.ino !== before.ino) {
                return false;
            }
            const bytes = Buffer.alloc((/* inlined export .FILE_LOG_DIAGNOSTIC_MAX_BYTES */65536) + 1);
            let offset = 0;
            while(offset < bytes.length){
                const count = (0,external_node_fs_namespaceObject.readSync)(file, bytes, offset, bytes.length - offset, null);
                if (count === 0) {
                    break;
                }
                offset += count;
            }
            return offset === record.sourceBytes && isLaunchSource(bytes.subarray(0, offset).toString('utf8'), record.launchAttemptId);
        } finally{
            (0,external_node_fs_namespaceObject.closeSync)(file);
        }
    }
    syncDirectory(path) {
        let file;
        try {
            file = (0,external_node_fs_namespaceObject.openSync)(path, external_node_fs_namespaceObject.constants.O_RDONLY);
            (0,external_node_fs_namespaceObject.fsyncSync)(file);
        } catch  {
        // Directory fsync is unavailable on some platforms, including Windows. The outbox
        // guarantees process-crash recovery, not survival of every filesystem/power failure.
        } finally{
            if (file !== undefined) {
                try {
                    (0,external_node_fs_namespaceObject.closeSync)(file);
                } catch  {
                // Best effort directory sync must not replace the committed write result.
                }
            }
        }
    }
}

;

export { receiptPattern, isLaunchSource, CrashUploadStore };
