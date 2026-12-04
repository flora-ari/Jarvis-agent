import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { ADAPTER_STARTUP_FAILURE_ID } from './modules/startup-failure/consts';
import { base_LogLevel } from '../../../../../../platform-interface/contract/base';
import { startupDiagnosticsPayload } from './modules/startup-failure/diagnostics';
import { startupFailurePayload } from './modules/startup-failure/utils';
import { LAUNCH_CRASH_ID } from './modules/startup-failure/consts';
import { CrashUploadDeferred } from './modules/crash-upload/queue-type';
import { FileLogUploadFailure } from './modules/file/modules/uploader/type';
import { startupErrorDiagnostic } from './modules/startup-failure/diagnostics';
import { windowsReturnedRestarts } from '../update/modules/returned-update/index';
import { readRestartEvidence } from '../update/modules/restart-journal/index';
import { ReturnedUpdateReporter } from '../update/modules/returned-update/index';
import { RETURNED_UPDATE_EVENT } from '../update/modules/returned-update/index';
import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { prepareMetricPoints } from '../../../../../../platform-interface/metrics/index';
import { CRASH_REPORT_ID } from './modules/crash-upload/consts';
import { uncaughtExceptionDiagnostic } from './modules/uncaught-exception/utils';
import { crashResourceSnapshot } from './modules/crash-diagnostics/index';
import { resolveElectronCrashIdentity } from './modules/crash-diagnostics/identity';
import { uploadClientNodeCrashLogs } from './modules/crash-upload/index';
import { CrashReportLimiter } from './modules/crash-diagnostics/report-limiter';
import { sanitizeRuntimeDiagnosticText } from './modules/runtime-diagnostics/utils';
import { LOGS_PUSH_TARGET } from './consts';
import { LogsContext } from './modules/context/index';
import { LogsDispatcher } from './modules/dispatcher/index';
import { FileLogsPushTarget } from './modules/file/index';
import { RuntimeDiagnostics } from './modules/runtime-diagnostics/index';
import { NODE_TELEMETRY_DIAGNOSTICS } from './modules/telemetry-delivery/consts';
import { diagnostics_NodeTelemetryDeliveryDiagnostics as NodeTelemetryDeliveryDiagnostics } from './modules/telemetry-delivery/diagnostics';
import { CLIENT_NODE_RUNTIME_WATCHER } from '../../../../consts/identifiers';
import { SentryMetricsSink } from './modules/metrics/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../consts/identifiers';
import { PreferencesShellService } from '../preferences/index';
import * as external_electron_ from 'electron';
import * as external_node_path_ from 'node:path';
import { isPlainObject as lodash_es_isPlainObject } from 'lodash-es';
import { __decorate, __metadata } from 'tslib';
import { multiInject, inject, optional as optional_optional, postConstruct, injectable } from 'inversify';



















































class LogsShellService extends readonly_events_ReadonlyEvents {
    registerLifecycleListeners() {
        external_electron_.app.on('before-quit', this.handleBeforeQuit);
        external_electron_.app.on('browser-window-created', this.handleBrowserWindowCreated);
        external_electron_.app.on('render-process-gone', this.handleRenderProcessGone);
        external_electron_.app.on('child-process-gone', this.handleChildProcessGone);
        process.on('uncaughtException', this.handleUncaughtException);
    }
    async initialize() {
        this.runtimeDiagnostics.start();
        try {
            await this.context.getDeviceId();
        } catch  {
        // Device identity prewarming is best effort and must not block Adapter launch.
        }
    }
    /** Adapter-private barrier: finish or time out before launch exposes its original failure. */ async reportStartupFailure(stage, error) {
        await this.reportStartupDiagnostic(ADAPTER_STARTUP_FAILURE_ID, base_LogLevel.Error, {
            ...startupDiagnosticsPayload(this.logsConfig),
            ...startupFailurePayload(stage, error)
        });
    }
    async reportStartupDegraded(failures) {
        if (failures.length === 0) {
            return;
        }
        await this.reportStartupDiagnostic('desktop_launch_degraded', base_LogLevel.Warning, {
            ...startupDiagnosticsPayload(this.logsConfig),
            startup_outcome: 'degraded',
            success_boundary: 'desktop_launch_completed',
            failed_modules: failures.map(({ stage })=>stage),
            failures: failures.map(({ stage, error })=>startupFailurePayload(stage, error))
        });
    }
    /** Main-only confirmation after the complete Shell launch boundary. */ reportLaunchSuccess() {
        if (this.launchOutcome === 'crash') {
            return Promise.resolve();
        }
        this.launchOutcome = 'success';
        this.launchSuccessReport ??= this.reportStartupDiagnostic('desktop_launch_success', base_LogLevel.Info, {
            ...startupDiagnosticsPayload(this.logsConfig),
            startup_outcome: 'success',
            success_boundary: 'desktop_launch_completed'
        }, false);
        return this.launchSuccessReport;
    }
    async reportStartupDiagnostic(id, level, payload, issue = true) {
        let timeout;
        try {
            this.assertActive();
            const entry = this.context.enrichAnonymous('node', {
                id,
                issue,
                level,
                payload
            });
            if (id === ADAPTER_STARTUP_FAILURE_ID) {
                this.startupEntries.push(entry);
            }
            const report = this.dispatcher.dispatch(new Set([
                (/* inlined export .PushTarget.Console */"console"),
                (/* inlined export .PushTarget.File */"file"),
                (/* inlined export .PushTarget.Sentry */"sentry")
            ]), ()=>entry);
            try {
                // Dispatch reaches File append synchronously, before waiting on any remote target.
                this.file.flush();
            } catch  {
            // A local persistence failure must not prevent independent Sentry delivery.
            }
            const deadline = new Promise((resolve)=>{
                timeout = setTimeout(resolve, (/* inlined export .STARTUP_FAILURE_REPORT_TIMEOUT_MS */5000));
            });
            await Promise.race([
                report,
                deadline
            ]);
        } catch  {
        // Reporting is independent of startup success and must not replace the original error.
        } finally{
            if (timeout !== undefined) {
                clearTimeout(timeout);
            }
            try {
                this.file.flush();
            } catch  {
            // File storage may itself be the reason startup failed; never report recursively.
            }
        }
    }
    /** Finish crash diagnostics while the Native peer and File/Sentry targets are still alive. */ reportLaunchCrash() {
        if (this.launchOutcome === 'success') {
            return Promise.resolve();
        }
        this.launchOutcome = 'crash';
        this.launchCrashReport ??= this.performLaunchCrashReport();
        return this.launchCrashReport;
    }
    async performLaunchCrashReport() {
        const diagnostics = startupDiagnosticsPayload(this.logsConfig);
        const controller = new AbortController();
        let timeout;
        try {
            const deadline = new Promise((resolve)=>{
                timeout = setTimeout(()=>{
                    controller.abort();
                    resolve({
                        upload_status: 'timeout'
                    });
                }, (/* inlined export .LAUNCH_CRASH_UPLOAD_TIMEOUT_MS */30000));
            });
            const payload = await Promise.race([
                this.uploadLaunchCrash(controller.signal, diagnostics),
                deadline
            ]);
            clearTimeout(timeout);
            const entry = this.context.enrichAnonymous('node', {
                id: LAUNCH_CRASH_ID,
                issue: true,
                level: base_LogLevel.Error,
                payload: {
                    ...diagnostics,
                    ...startupDiagnosticsPayload(this.logsConfig),
                    ...payload
                }
            });
            const report = this.dispatcher.dispatch(new Set([
                (/* inlined export .PushTarget.Console */"console"),
                (/* inlined export .PushTarget.File */"file"),
                (/* inlined export .PushTarget.Sentry */"sentry")
            ]), ()=>entry);
            const reportDeadline = new Promise((resolve)=>{
                timeout = setTimeout(resolve, (/* inlined export .STARTUP_FAILURE_REPORT_TIMEOUT_MS */5000));
            });
            // Overall launch failure is searchable even when no module-specific Issue exists.
            await Promise.race([
                report,
                reportDeadline
            ]);
        } catch  {
        // Neither upload nor telemetry failure may prevent startup recovery and teardown.
        } finally{
            clearTimeout(timeout);
            controller.abort();
            try {
                this.file.flush();
            } catch  {
            // Preserve the original launch failure even when local persistence is unavailable.
            }
        }
    }
    async uploadLaunchCrash(signal, diagnostics) {
        try {
            this.assertActive();
            try {
                const entry = this.context.enrichAnonymous('node', {
                    id: `${LAUNCH_CRASH_ID}_detected`,
                    level: base_LogLevel.Error,
                    payload: diagnostics
                });
                this.startupEntries.push(entry);
                await this.file.push(entry);
                this.file.flush();
            } catch  {
            // An append failure must not stop an attempt to upload existing records.
            }
            this.assertNotCancelled(signal);
            // The durable crash channel is independent of a stalled full/manual upload and Native.
            const logId = await this.file.uploadLaunchCrash(signal, this.startupEntries);
            if (logId === null) {
                return {
                    upload_status: 'empty'
                };
            }
            return {
                upload_status: 'completed',
                log_upload_id: logId
            };
        } catch (error) {
            if (error instanceof CrashUploadDeferred) {
                return error.diagnostic;
            }
            const payload = {
                upload_status: signal.aborted ? 'timeout' : 'failed'
            };
            if (error instanceof FileLogUploadFailure) {
                const operation = Object.getOwnPropertyDescriptor(error, 'operation')?.value;
                const cause = Object.getOwnPropertyDescriptor(error, 'cause')?.value;
                if (typeof operation === 'string' && [
                    'device_identity',
                    'snapshot',
                    'archive',
                    'upload'
                ].includes(operation)) {
                    payload.upload_operation = operation;
                }
                for (const [key, value] of Object.entries(startupErrorDiagnostic(cause))){
                    payload[`upload_error_${key}`] = value;
                }
            }
            return payload;
        }
    }
    push(params) {
        return this.pushFrom('node', params);
    }
    /** Main-only checkpoint before handing control to an external installer. */ async flushLocalDiagnostics() {
        await this.file.flushForQuery();
    }
    /** Main-only. Each platform persists its observation before requesting delivery. */ async reportReturnedUpdate(readWindows) {
        const config = this.logsConfig;
        if (!config || this.disposed) {
            return;
        }
        if (!this.returnedUpdateReporter) {
            const channel = config.releaseChannel ?? 'default';
            const macPaths = config.macUpdateArchivePaths;
            let userData;
            let observations;
            if (process.platform === 'win32') {
                userData = config.updateRestartUserData ?? external_electron_.app.getPath('userData');
                observations = ()=>{
                    const winObs = readWindows ? windowsReturnedRestarts(readWindows()) : [];
                    const seen = new Set(winObs.flatMap((entry)=>[
                            entry.restart_id,
                            entry.upgrade_funnel_id
                        ].filter((id)=>Boolean(id))));
                    const journalObs = readRestartEvidence(userData, channel).filter((entry)=>!seen.has(entry.restart_id) && (!entry.upgrade_funnel_id || !seen.has(entry.upgrade_funnel_id)));
                    return [
                        ...winObs,
                        ...journalObs
                    ];
                };
            } else if (process.platform === 'darwin') {
                if (!macPaths && !config.updateRestartUserData) {
                    return;
                }
                userData = macPaths?.userData ?? config.updateRestartUserData ?? external_electron_.app.getPath('userData');
                observations = ()=>readRestartEvidence(userData, channel);
            } else if (process.platform === 'linux') {
                userData = config.updateRestartUserData ?? external_electron_.app.getPath('userData');
                observations = ()=>readRestartEvidence(userData, channel);
            } else {
                return;
            }
            this.returnedUpdateReporter = new ReturnedUpdateReporter((0,external_node_path_.join)(userData, 'update-report-delivery', channel, config.defaultEnvironment), observations, async (entry, signal)=>await this.file.uploadRestartEvidence(entry.restart_id, signal, entry.windowsRestart), async (entry, uploadId)=>await this.notifyReturnedUpdate(entry, uploadId));
        }
        await this.returnedUpdateReporter.run();
    }
    async notifyReturnedUpdate(entry, uploadId) {
        await this.pushAnonymousRemoteDiagnostics({
            id: RETURNED_UPDATE_EVENT,
            target: [
                (/* inlined export .PushTarget.Sentry */"sentry")
            ],
            level: base_LogLevel.Warning,
            issue: true,
            payload: {
                operation_kind: 'upgrade',
                reason_code: 'returned_to_source',
                restart_id: entry.restart_id,
                ...entry.attempt_id ? {
                    attempt_id: entry.attempt_id
                } : {},
                ...entry.upgrade_funnel_id ? {
                    upgrade_funnel_id: entry.upgrade_funnel_id
                } : {},
                source_build: entry.source_build,
                target_build: entry.target_build,
                actual_build: entry.actual_build,
                source_version: entry.source_version,
                target_version: entry.target_version,
                actual_version: entry.actual_version,
                observed_at: entry.next_launch_at,
                ...entry.install_path_matches !== undefined ? {
                    install_path_matches: entry.install_path_matches
                } : {},
                upload_status: uploadId ? 'completed' : 'pending',
                ...uploadId ? {
                    log_upload_id: uploadId
                } : {}
            }
        });
    }
    /** Main-only diagnostics; keeps account/device identity out of every selected target. */ async pushAnonymous(params) {
        this.assertActive();
        const entry = this.context.enrichAnonymous('node', params);
        await this.dispatcher.dispatch(this.resolveTargetNames(params), ()=>entry);
    }
    /** Main-only continuation after a diagnostic's local checkpoint; do not append File twice. */ async pushAnonymousRemoteDiagnostics(params) {
        this.assertActive();
        const entry = this.context.enrichAnonymous('node', params);
        await this.dispatcher.dispatch(new Set([
            (/* inlined export .PushTarget.Sentry */"sentry")
        ]), ()=>entry);
    }
    async pushFrom(layer, params) {
        this.assertActive();
        const entry = this.context.enrich(layer, params);
        this.runtimeDiagnostics?.observeLogEvent?.(entry.id, entry.payload);
        const targetNames = this.resolveTargetNames(params);
        await this.dispatcher.dispatch(targetNames, ()=>entry);
    }
    /** Main-owned telemetry with a shared attempt cohort, independent of account state. */ async reportDesktopFunnel(event) {
        this.assertActive();
        const isStart = event.result === 'started';
        if (!Number.isSafeInteger(event.started_at) || event.started_at <= 0 || !isStart && (event.finished_at === undefined || !Number.isSafeInteger(event.finished_at) || event.finished_at < event.started_at)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Invalid desktop funnel timestamp.');
        }
        const payload = {};
        for (const [key, value] of Object.entries({
            ...event,
            app_build: this.logsConfig?.desktopBuild,
            channel: this.logsConfig?.releaseChannel
        })){
            if (value !== undefined) {
                payload[key] = value;
            }
        }
        const log = this.context.enrichAnonymous('node', {
            id: isStart ? 'desktop_funnel_started' : 'desktop_funnel_finished',
            level: base_LogLevel.Info,
            payload
        });
        const entry = {
            ...log,
            // Keep the attempt on the packaged route even if preferences change mid-update.
            runtime_environment: this.logsConfig?.defaultEnvironment ?? log.runtime_environment,
            sentryTimestamp: event.started_at
        };
        await this.dispatcher.dispatch(new Set([
            (/* inlined export .PushTarget.File */"file"),
            (/* inlined export .PushTarget.Sentry */"sentry")
        ]), ()=>entry);
    }
    pushMetrics(params) {
        return this.pushMetricsFrom('node', params);
    }
    async pushMetricsFrom(layer, params) {
        this.assertActive();
        const environment = this.context.readEnvironment();
        const points = prepareMetricPoints(params, this.context.metricAttributes(layer, environment));
        if (points.length === 0) {
            return;
        }
        const recordMetrics = async ()=>{
            this.metrics.push(points, environment);
        };
        const results = await Promise.allSettled([
            recordMetrics(),
            ...points.map(async (point)=>{
                await this.pushFrom(layer, {
                    id: point.name,
                    level: base_LogLevel.Info,
                    payload: {
                        type: point.type,
                        value: point.value,
                        ...point.unit === undefined ? {} : {
                            unit: point.unit
                        },
                        ...point.attributes === undefined ? {} : {
                            attributes: point.attributes
                        }
                    }
                });
            })
        ]);
        const failure = results.find((result)=>result.status === 'rejected');
        if (failure?.status === 'rejected') {
            throw interface_error_InterfaceError(failure.reason);
        }
    }
    resolveTargetNames({ target, issue }) {
        const targetNames = new Set([
            (/* inlined export .PushTarget.Console */"console"),
            (/* inlined export .PushTarget.File */"file")
        ]);
        if (issue === true) {
            targetNames.add((/* inlined export .PushTarget.Sentry */"sentry"));
        }
        if (typeof target === 'string') {
            targetNames.add(target);
        } else if (target !== undefined) {
            for (const targetName of target){
                targetNames.add(targetName);
            }
        }
        return targetNames;
    }
    async getLocalUploadState() {
        this.assertActive();
        return this.uploadState;
    }
    async openDirectory() {
        this.assertActive();
        await this.file.openDirectory();
    }
    async uploadLocal(params) {
        if (params?.crashReportId !== undefined) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'Crash correlation requires a background upload.');
        }
        await this.runUpload(undefined, undefined, 'local', this.readUploadStartTime(params), params?.reason);
    }
    async uploadLocalInBackground(params) {
        this.assertActive();
        const startTime = this.readUploadStartTime(params);
        if (params?.crashReportId !== undefined) {
            try {
                // Enqueue before waiting on any manual/remote task or initiating network work.
                return await this.file.uploadWebCrash(params.crashReportId, startTime);
            } catch (error) {
                if (error instanceof CrashUploadDeferred) {
                    throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'The crash log upload has not completed.');
                }
                throw this.cleanError(error, 'The crash log upload failed.');
            }
        }
        while(this.uploadFlight){
            try {
                await this.uploadFlight;
            } catch  {
            // A previous snapshot or failed upload must not replace this fresh background snapshot.
            }
        }
        return await this.runUpload(undefined, undefined, 'background', startTime, params?.reason);
    }
    readUploadStartTime(params) {
        if (params === undefined) {
            return undefined;
        }
        if (!lodash_es_isPlainObject(params) || Object.keys(params).some((key)=>key !== 'startTime' && key !== 'crashReportId' && key !== 'reason') || params.reason !== undefined && params.reason !== 'feedback' || params.reason === 'feedback' && params.crashReportId !== undefined || params.crashReportId !== undefined && (typeof params.crashReportId !== 'string' || params.crashReportId.length !== 32 || !CRASH_REPORT_ID.test(params.crashReportId))) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The local log upload parameters are invalid.');
        }
        const startTime = params.startTime;
        if (startTime !== undefined && (!Number.isFinite(startTime) || startTime < 0)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.InvalidArgument, 'The log upload start time is invalid.');
        }
        return startTime;
    }
    async aggregateRemote(period, signal) {
        this.assertActive();
        return await this.file.aggregateRemote(period, signal);
    }
    async uploadRemote(requestId, signal, onProgress, selection) {
        return await this.runUpload({
            onProgress,
            requestId,
            signal,
            ...selection === undefined ? {} : {
                selection
            }
        });
    }
    async runUpload(remote, launchCrashSignal, trigger = 'local', startTime, reason) {
        this.assertActive();
        if (this.uploading || this.launchCrashReport !== undefined && !launchCrashSignal) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'A local log upload is already in progress.');
        }
        this.uploading = true;
        try {
            const flight = launchCrashSignal ? this.file.uploadLaunchCrash(launchCrashSignal, this.startupEntries) : this.performUpload(remote, trigger, startTime, reason);
            this.uploadFlight = flight;
            return await flight;
        } finally{
            this.uploading = false;
            this.uploadFlight = undefined;
        }
    }
    dispose() {
        if (this.disposed) {
            return;
        }
        this.returnedUpdateReporter?.dispose();
        this.crashReports.dispose();
        this.disposed = true;
        external_electron_.app.removeListener('before-quit', this.handleBeforeQuit);
        external_electron_.app.removeListener('browser-window-created', this.handleBrowserWindowCreated);
        external_electron_.app.removeListener('render-process-gone', this.handleRenderProcessGone);
        external_electron_.app.removeListener('child-process-gone', this.handleChildProcessGone);
        process.removeListener('uncaughtException', this.handleUncaughtException);
        for (const detach of this.observedWindows.values()){
            detach();
        }
        this.runtimeDiagnostics.dispose();
        this.telemetryDelivery?.dispose();
        this.file.dispose();
        for (const target of this.targets){
            if (target === this.file) {
                continue;
            }
            try {
                target.dispose();
            } catch  {
            // Logs targets must never recursively report their own shutdown failure.
            }
        }
    }
    async reportUncaughtException(error, origin) {
        try {
            this.assertActive();
            const sessionId = this.readCrashSessionId();
            const diagnostic = uncaughtExceptionDiagnostic(error);
            const consolePipeClosed = diagnostic.code === 'EPIPE' && typeof diagnostic.stack === 'string' && diagnostic.stack.includes('node:internal/console/');
            const entry = this.context.enrich('node', {
                id: 'electron_main_uncaught_exception',
                level: base_LogLevel.Error,
                issue: !consolePipeClosed,
                payload: {
                    error: diagnostic,
                    origin,
                    process_type: 'main',
                    reason: 'uncaught_exception',
                    handler_requested_exit: false,
                    launch_outcome: this.launchOutcome ?? 'pending',
                    ...sessionId === undefined ? {} : {
                        main_session_id: sessionId
                    },
                    runtime_versions: {
                        electron: process.versions.electron ?? null,
                        node: process.versions.node,
                        chromium: process.versions.chrome ?? null
                    },
                    lifecycle: {
                        before_quit_observed: this.beforeQuitObserved,
                        window_query_session_end_observed: this.windowQuerySessionEndObserved,
                        window_session_end_observed: this.windowSessionEndObserved
                    },
                    resources: crashResourceSnapshot()
                }
            });
            // The exception may come from stderr itself. Ordinary pushFrom routing adds
            // Console, whose asynchronous write failure would re-enter this handler.
            const reporting = this.dispatcher.dispatch(new Set([
                (/* inlined export .PushTarget.File */"file"),
                (/* inlined export .PushTarget.Sentry */"sentry")
            ]), ()=>entry);
            try {
                this.file.flush();
            } catch  {
            // A local write failure must not prevent independent Sentry delivery.
            }
            await reporting;
        } catch  {
        // No recursive error reporting or process/UI side effects at the last-resort boundary.
        }
    }
    async reportCrash(id, payload, issue = true) {
        try {
            const identity = resolveElectronCrashIdentity(id, payload);
            const environment = this.context.readEnvironment();
            const sessionId = this.readCrashSessionId();
            const basePayload = {
                ...payload,
                ...identity?.exitCodeHex === undefined || identity.exitCodeHex === 'unknown' ? {} : {
                    exit_code_hex: identity.exitCodeHex
                },
                ...sessionId === undefined ? {} : {
                    crash_session_id: sessionId
                }
            };
            const decision = this.crashReports.observe({
                id,
                signature: identity?.key ?? id,
                payload: basePayload,
                environment
            });
            const crashReportId = decision.crashReportId;
            if (!decision.report) {
                await this.pushFrom('node', {
                    id,
                    level: base_LogLevel.Error,
                    issue: false,
                    payload: {
                        ...basePayload,
                        crash_report_id: crashReportId,
                        remote_report_suppressed: true,
                        occurrence_count: decision.occurrences,
                        suppression_reason: decision.capacityLimited ? 'capacity' : 'same_fault'
                    }
                });
                return;
            }
            const crashPayload = {
                ...basePayload,
                crash_report_id: crashReportId,
                lifecycle: {
                    before_quit_observed: this.beforeQuitObserved,
                    window_query_session_end_observed: this.windowQuerySessionEndObserved,
                    window_session_end_observed: this.windowSessionEndObserved
                },
                resources: crashResourceSnapshot()
            };
            const reporting = this.pushFrom('node', {
                id,
                level: base_LogLevel.Error,
                issue,
                payload: crashPayload,
                target: (/* inlined export .PushTarget.Sentry */"sentry")
            });
            try {
                await this.file.flushForQuery();
            } catch  {
            // The independent outbox can still retain a bounded crash record.
            }
            const trafficLane = this.readTrafficLane();
            const upload = this.logsConfig === undefined ? Promise.resolve() : uploadClientNodeCrashLogs(this.logsConfig, {
                trigger: 'electron_crash',
                crashReportId,
                environment,
                fallbackEntry: this.context.enrichAnonymous('node', {
                    id,
                    level: base_LogLevel.Error,
                    payload: crashPayload
                }),
                ...trafficLane ? {
                    trafficLane
                } : {}
            });
            await Promise.allSettled([
                reporting,
                upload
            ]);
        } catch  {
        // Crash reporting must never trigger another log or change process behavior.
        }
    }
    readTrafficLane() {
        try {
            return this.preferences?.trafficLane.value ?? null;
        } catch  {
            return null;
        }
    }
    readCrashSessionId() {
        if (this.crashSessionId === undefined) {
            this.crashSessionId = null;
            try {
                const attemptId = this.logsConfig?.startupDiagnostics?.getSnapshot().attemptId;
                const sessionId = attemptId?.replaceAll('-', '');
                if (sessionId !== undefined && CRASH_REPORT_ID.test(sessionId)) {
                    this.crashSessionId = sessionId;
                }
            } catch  {
            // Missing launch context must not prevent the original crash report.
            }
        }
        return this.crashSessionId ?? undefined;
    }
    async reportCrashSummary(summary) {
        try {
            const params = {
                id: 'electron_crash_repeated',
                level: base_LogLevel.Warning,
                issue: false,
                target: (/* inlined export .PushTarget.Sentry */"sentry"),
                payload: {
                    ...summary.payload,
                    source_log_id: summary.id,
                    crash_report_id: summary.crashReportId,
                    occurrence_count: summary.occurrences,
                    suppressed_count: summary.suppressed,
                    first_occurred_at: summary.firstOccurredAt,
                    last_occurred_at: summary.lastOccurredAt,
                    window_ms: (/* inlined export .CRASH_REPORT_WINDOW_MS */60000),
                    suppression_reason: summary.capacityLimited ? 'capacity' : 'same_fault'
                }
            };
            // Account/environment may change during the window. Counts retain their original
            // destination, without borrowing the identity of a newly signed-in account.
            const entry = {
                ...this.context.enrichAnonymous('node', params),
                runtime_environment: summary.environment
            };
            await this.dispatcher.dispatch(this.resolveTargetNames(params), ()=>entry);
        } catch  {
        // A summary is best effort and must never recursively generate another crash report.
        }
    }
    async finishRuntimeIssueReports() {
        try {
            await this.runtimeDiagnostics.flushIssues();
        } catch  {
        // A failed Issue flush must never keep the application running.
        }
        this.dispose();
        try {
            external_electron_.app.quit();
        } catch  {
        // Electron may already be terminating after the bounded Issue flush.
        }
    }
    async performUpload(remote, trigger = 'local', startTime, reason) {
        this.assertNotCancelled(remote?.signal);
        this.setUploadState({
            status: (/* inlined export .LocalLogUploadStatus.Uploading */"uploading"),
            progress: 0,
            trigger: remote === undefined ? trigger : 'remote',
            ...startTime === undefined ? {} : {
                startTime
            },
            logId: null,
            error: null
        });
        this.emit('uploadStatusChanged', (/* inlined export .LocalLogUploadStatus.Uploading */"uploading"));
        this.emit('uploadProgressChanged', 0);
        remote?.onProgress(0);
        try {
            const onProgress = (progress)=>{
                if (Number.isFinite(progress) && progress > this.uploadState.progress && progress < 1) {
                    this.setUploadState({
                        ...this.uploadState,
                        progress
                    });
                    this.emit('uploadProgressChanged', progress);
                    remote?.onProgress(progress);
                }
            };
            let logId;
            if (remote) {
                logId = await this.file.uploadRemote(remote.requestId, remote.signal, onProgress, remote.selection);
            } else {
                logId = reason === undefined ? await this.file.upload(onProgress, startTime) : await this.file.upload(onProgress, startTime, reason);
            }
            this.assertNotCancelled(remote?.signal);
            this.setUploadState({
                ...this.uploadState,
                progress: 1
            });
            this.emit('uploadProgressChanged', 1);
            remote?.onProgress(1);
            this.setUploadState({
                ...this.uploadState,
                status: (/* inlined export .LocalLogUploadStatus.Completed */"completed"),
                logId
            });
            this.emit('uploadStatusChanged', (/* inlined export .LocalLogUploadStatus.Completed */"completed"));
            return logId;
        } catch (error) {
            let failure = this.cleanError(error, 'The local log upload failed.');
            if (remote?.signal.aborted) {
                failure = interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The local log upload was cancelled.');
            }
            this.setUploadState({
                ...this.uploadState,
                status: (/* inlined export .LocalLogUploadStatus.Failed */"failed"),
                error: Object.freeze({
                    code: failure.code,
                    message: failure.message
                })
            });
            this.emit('uploadStatusChanged', (/* inlined export .LocalLogUploadStatus.Failed */"failed"));
            throw failure;
        }
    }
    setUploadState(state) {
        this.uploadState = Object.freeze(state);
        this.emit('uploadStateChanged', this.uploadState);
    }
    assertNotCancelled(signal) {
        if (signal?.aborted) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'The local log upload was cancelled.');
        }
    }
    cleanError(error, fallbackMessage) {
        const normalized = interface_error_InterfaceError(error, fallbackMessage);
        return interface_error_InterfaceError(normalized.code, normalized.message);
    }
    assertActive() {
        if (this.disposed) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The logs module has been disposed.');
        }
    }
    constructor(...args){
        super(...args), this.startupEntries = [], this.crashReports = new CrashReportLimiter((summary)=>{
            this.reportCrashSummary(summary);
        }), this.disposed = false, this.beforeQuitObserved = false, this.windowQuerySessionEndObserved = false, this.windowSessionEndObserved = false, this.observedWindows = new Map(), this.finishingRuntimeIssues = false, this.uploading = false, this.uploadState = Object.freeze({
            status: null,
            progress: 0,
            trigger: null,
            logId: null,
            error: null
        }), this.handleBeforeQuit = (event)=>{
            this.beforeQuitObserved = true;
            if (this.finishingRuntimeIssues) {
                event.preventDefault();
                return;
            }
            if (!this.runtimeDiagnostics.hasPendingIssues()) {
                this.dispose();
                return;
            }
            event.preventDefault();
            this.finishingRuntimeIssues = true;
            this.file.flush();
            this.finishRuntimeIssueReports();
        }, this.handleBrowserWindowCreated = (_event, window)=>{
            if (this.observedWindows.has(window)) {
                return;
            }
            const detach = ()=>{
                window.removeListener('query-session-end', this.handleWindowQuerySessionEnd);
                window.removeListener('session-end', this.handleWindowSessionEnd);
                window.removeListener('closed', detach);
                this.observedWindows.delete(window);
            };
            this.observedWindows.set(window, detach);
            window.on('query-session-end', this.handleWindowQuerySessionEnd);
            window.on('session-end', this.handleWindowSessionEnd);
            window.once('closed', detach);
        }, this.handleWindowQuerySessionEnd = ()=>{
            this.windowQuerySessionEndObserved = true;
        }, this.handleWindowSessionEnd = ()=>{
            this.windowSessionEndObserved = true;
        }, this.handleChildProcessGone = (_event, details)=>{
            if (details.reason === 'clean-exit') {
                return;
            }
            const runtimeWatcher = this.runtimeWatcher;
            const reportedByRuntime = runtimeWatcher !== undefined && (details.serviceName === runtimeWatcher.serviceName || details.name === runtimeWatcher.serviceName);
            this.reportCrash('electron_child_crashed', {
                exit_code: details.exitCode,
                child_process_type: details.type,
                process_name: sanitizeRuntimeDiagnosticText(details.name ?? details.serviceName ?? details.type)?.message.slice(0, 128) ?? 'unknown',
                ...details.serviceName === undefined ? {} : {
                    service_name: sanitizeRuntimeDiagnosticText(details.serviceName)?.message.slice(0, 128) ?? 'unknown'
                },
                process_type: 'child',
                reason: details.reason
            }, !reportedByRuntime);
        }, this.handleRenderProcessGone = (_event, webContents, details)=>{
            if (details.reason === 'clean-exit') {
                return;
            }
            this.reportCrash('electron_renderer_crashed', {
                exit_code: details.exitCode,
                process_type: 'renderer',
                reason: details.reason,
                web_contents_id: webContents.id
            });
        }, this.handleUncaughtException = (error, origin)=>{
            // Owning this event also suppresses Electron's default uncaught-exception dialog.
            // Reporting observes the failure; it must not quit, relaunch, or claim recovery.
            this.reportUncaughtException(error, origin);
        };
    }
}
__decorate([
    multiInject(LOGS_PUSH_TARGET),
    __metadata("design:type", Object)
], LogsShellService.prototype, "targets", void 0);
__decorate([
    inject(LogsContext),
    __metadata("design:type", typeof LogsContext === "undefined" ? Object : LogsContext)
], LogsShellService.prototype, "context", void 0);
__decorate([
    inject(LogsDispatcher),
    __metadata("design:type", typeof LogsDispatcher === "undefined" ? Object : LogsDispatcher)
], LogsShellService.prototype, "dispatcher", void 0);
__decorate([
    inject(FileLogsPushTarget),
    __metadata("design:type", typeof FileLogsPushTarget === "undefined" ? Object : FileLogsPushTarget)
], LogsShellService.prototype, "file", void 0);
__decorate([
    inject(RuntimeDiagnostics),
    __metadata("design:type", typeof RuntimeDiagnostics === "undefined" ? Object : RuntimeDiagnostics)
], LogsShellService.prototype, "runtimeDiagnostics", void 0);
__decorate([
    inject(NODE_TELEMETRY_DIAGNOSTICS),
    optional_optional(),
    __metadata("design:type", typeof NodeTelemetryDeliveryDiagnostics === "undefined" ? Object : NodeTelemetryDeliveryDiagnostics)
], LogsShellService.prototype, "telemetryDelivery", void 0);
__decorate([
    inject(CLIENT_NODE_RUNTIME_WATCHER),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeRuntimeWatcher === "undefined" ? Object : ClientNodeRuntimeWatcher)
], LogsShellService.prototype, "runtimeWatcher", void 0);
__decorate([
    inject(SentryMetricsSink),
    __metadata("design:type", typeof SentryMetricsSink === "undefined" ? Object : SentryMetricsSink)
], LogsShellService.prototype, "metrics", void 0);
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], LogsShellService.prototype, "logsConfig", void 0);
__decorate([
    inject(PreferencesShellService),
    optional_optional(),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], LogsShellService.prototype, "preferences", void 0);
__decorate([
    postConstruct(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], LogsShellService.prototype, "registerLifecycleListeners", null);
LogsShellService = __decorate([
    injectable()
], LogsShellService);

;

export { LogsShellService };
