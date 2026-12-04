import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { SentryLogsPushTarget } from '../sentry/index';
import { createCrashUploadLogReceipt } from './sentry-confirmation';
import { CrashUploadQueue } from './queue';
import { crashUploadFailureDiagnostic } from './diagnostics';
import { CRASH_UPLOAD_UUID } from './consts';
import { CRASH_REPORT_ID } from './consts';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { CrashQueueFailure } from './queue-type';
import { readNativeMinidump } from './native-minidump';
import { localLogSelection } from '../collection-policy/index';
import { serializeDiagnosticEntries } from '../file-store/utils';
import { LogQueryWorker } from '../query-worker/index';
import { Container } from 'inversify';
import * as external_node_path_ from 'node:path';
















const crash_upload_queues = new Map();
const crash_upload_report = async (config, entry)=>{
    let target;
    let receipt;
    let timeout;
    try {
        const container = new Container({
            autobind: true,
            defaultScope: 'Singleton'
        });
        container.bind(CLIENT_NODE_LOGS_CONFIG).toConstantValue(config);
        target = container.get(SentryLogsPushTarget);
        receipt = createCrashUploadLogReceipt(container, entry);
        const deliver = async ()=>{
            try {
                await target.push(entry);
                return await receipt.confirmed;
            } catch  {
                return false;
            }
        };
        const deadline = new Promise((resolveDeadline)=>{
            timeout = setTimeout(()=>resolveDeadline(false), (/* inlined export .CRASH_UPLOAD_REPORT_TIMEOUT_MS */5000));
        });
        return await Promise.race([
            deliver(),
            deadline
        ]);
    } catch  {
        return false;
    } finally{
        clearTimeout(timeout);
        try {
            receipt?.dispose();
            target?.dispose();
        } catch  {
        // Diagnostic cleanup must never replace the original crash or retry outcome.
        }
    }
};
const getQueue = (config, artifactLane = 'logs')=>{
    const key = `${config.region}:${(0,external_node_path_.resolve)(config.filePath)}:${artifactLane}`;
    let queue = crash_upload_queues.get(key);
    if (!queue) {
        queue = new CrashUploadQueue(config, async (entry)=>await crash_upload_report(config, entry), undefined, artifactLane);
        crash_upload_queues.set(key, queue);
    }
    return queue;
};
const reportPreparationFailure = async (config, error, input)=>{
    const payload = {
        upload_status: 'failed',
        ...crashUploadFailureDiagnostic(error),
        ...typeof input?.launchAttemptId === 'string' && input.launchAttemptId.length === 36 && CRASH_UPLOAD_UUID.test(input.launchAttemptId) ? {
            launch_attempt_id: input.launchAttemptId
        } : {},
        ...typeof input?.crashReportId === 'string' && input.crashReportId.length === 32 && CRASH_REPORT_ID.test(input.crashReportId) ? {
            crash_report_id: input.crashReportId
        } : {},
        ...input?.artifactKind !== undefined && [
            'windows_native_minidump',
            'windows_native_full_dump',
            'windows_native_fatal_stderr'
        ].includes(input.artifactKind) ? {
            artifact_kind: input.artifactKind
        } : {}
    };
    await crash_upload_report(config, {
        id: 'crash_log_upload_failed',
        anonymous: true,
        issue: false,
        level: base_LogLevel.Warning,
        layer: 'node',
        platform: config.platform,
        runtime_environment: input?.environment ?? config.defaultEnvironment,
        app_version: config.appVersion,
        time: Date.now(),
        payload
    });
    return payload;
};
/** Independent artifact lane: Full upload cannot delay the minidump or private fatal stderr. */ const uploadClientNodeNativeArtifact = async (config, input, signal)=>{
    const identity = {
        artifactKind: input.artifactKind,
        launchAttemptId: input.launchAttemptId,
        environment: input.environment ?? config.defaultEnvironment
    };
    try {
        if (config.platform !== base_ClientRuntimePlatform.Windows) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        const queue = getQueue(config, input.artifactKind);
        const record = queue.enqueue({
            ...identity,
            trigger: 'native_crash',
            sourceFile: {
                sourceDirectory: input.sourceDirectory,
                fileName: input.fileName
            },
            ...input.appVersion === undefined ? {} : {
                appVersion: input.appVersion
            },
            ...input.capturedAt === undefined ? {} : {
                capturedAt: input.capturedAt
            },
            ...input.captureDurationMs === undefined ? {} : {
                captureDurationMs: input.captureDurationMs
            },
            ...input.captureReason === undefined ? {} : {
                captureReason: input.captureReason
            }
        });
        return await queue.deliver(record, false, signal);
    } catch (error) {
        return await reportPreparationFailure(config, error, identity);
    }
};
/** Copies immutable crash evidence before network work; never reads account or Native state. */ const uploadClientNodeNativeMinidump = async (config, input, signal)=>{
    const identity = {
        artifactKind: 'windows_native_minidump',
        launchAttemptId: input.launchAttemptId,
        environment: input.environment ?? config.defaultEnvironment
    };
    try {
        if (config.platform !== base_ClientRuntimePlatform.Windows) {
            throw new CrashQueueFailure('snapshot', 'invalid_source');
        }
        const queue = getQueue(config, 'windows_native_minidump');
        const record = queue.enqueue({
            ...identity,
            trigger: 'native_crash',
            source: readNativeMinidump(input.sourceDirectory, input.fileName),
            ...input.appVersion === undefined ? {} : {
                appVersion: input.appVersion
            },
            ...input.capturedAt === undefined ? {} : {
                capturedAt: input.capturedAt
            },
            ...input.captureDurationMs === undefined ? {} : {
                captureDurationMs: input.captureDurationMs
            },
            ...input.captureReason === undefined ? {} : {
                captureReason: input.captureReason
            }
        });
        return await queue.deliver(record, false, signal);
    } catch (error) {
        return await reportPreparationFailure(config, error, identity);
    }
};
/** Synchronously saves the bounded, immutable source before the first network await. */ const uploadClientNodeCrashSource = async (config, input, signal, trafficLane)=>{
    try {
        const queue = getQueue(config);
        const record = queue.enqueue(input);
        return await queue.deliver(record, false, signal, trafficLane);
    } catch (error) {
        return await reportPreparationFailure(config, error, input);
    }
};
/** Main-only startup path: no Adapter, Native, account, retained logs or device identity. */ const uploadClientNodeCrashDiagnostics = async (config, entries, signal, trafficLane)=>{
    const selection = localLogSelection();
    const selected = entries.filter((entry)=>entry.time >= selection.start && entry.time < selection.end);
    if (selected.length === 0) {
        return {
            upload_status: 'completed'
        };
    }
    const source = serializeDiagnosticEntries(selected);
    const launchAttemptId = selected[0]?.payload?.launch_attempt_id;
    if (!source || typeof launchAttemptId !== 'string') {
        return await reportPreparationFailure(config, new CrashQueueFailure('snapshot', 'invalid_source'));
    }
    return await uploadClientNodeCrashSource(config, {
        trigger: 'launch_crash',
        source,
        environment: config.defaultEnvironment,
        launchAttemptId
    }, signal, trafficLane);
};
/** Called once after Desktop has selected and locked the profile, before Native initialization. */ const replayClientNodeCrashUploads = async (config)=>{
    try {
        await Promise.all([
            getQueue(config).replay(),
            getQueue(config, 'windows_native_minidump').replay(),
            getQueue(config, 'windows_native_full_dump').replay(),
            getQueue(config, 'windows_native_fatal_stderr').replay()
        ]);
    } catch (error) {
        await reportPreparationFailure(config, error);
    }
};
const uploadClientNodeCrashLogs = async (config, options)=>{
    try {
        const selection = localLogSelection(options.startTime);
        const worker = new LogQueryWorker(config);
        const result = await worker.run({
            operation: 'source',
            selection,
            ...options.fallbackEntry === undefined ? {} : {
                fallbackSource: `${JSON.stringify(options.fallbackEntry)}\n`
            }
        });
        try {
            if (result.selectedBytes === 0 || !result.sourcePath || !result.sourceSha256) {
                return {
                    upload_status: 'completed'
                };
            }
            const { trafficLane, ...sourceOptions } = options;
            return await uploadClientNodeCrashSource(config, {
                ...sourceOptions,
                source: {
                    path: result.sourcePath,
                    byteLength: result.selectedBytes,
                    sha256: result.sourceSha256
                }
            }, undefined, trafficLane);
        } finally{
            try {
                await result.remove();
            } catch  {
            // Removing a temporary source must not replace the durable delivery outcome.
            }
        }
    } catch (error) {
        return await reportPreparationFailure(config, error, options);
    }
};

;

export { crash_upload_queues, crash_upload_report, getQueue, reportPreparationFailure, uploadClientNodeNativeArtifact, uploadClientNodeNativeMinidump, uploadClientNodeCrashSource, uploadClientNodeCrashDiagnostics, replayClientNodeCrashUploads, uploadClientNodeCrashLogs };
