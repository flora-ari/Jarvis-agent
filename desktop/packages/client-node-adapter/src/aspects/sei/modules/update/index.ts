import { readonly_events_ReadonlyEvents } from '../../../../base/readonly-events/index';
import { ReturnedUpdateSuppressionStore } from './modules/returned-suppression/index';
import { interface_error_InterfaceError } from '../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { base_UpdateCheckTrigger } from '../../../../../../platform-interface/contract/base';
import { updateInstallError } from './utils';
import { updateDiskSpaceError } from './utils';
import { createDiskSpacePreflightError } from './modules/disk-space-preflight/index';
import { UpdateRestartJournal } from './modules/restart-journal/index';
import { activeUpdateActions } from './utils';
import { UPDATE_CHECK_INTERVAL_MS } from './consts';
import { downloadFailureReason } from './modules/diagnostics/index';
import { updateFailureChange } from './utils';
import { shouldReportUpdateFailureIssue } from './modules/diagnostics/index';
import { base_LogLevel } from '../../../../../../platform-interface/contract/base';
import { updateErrorDiagnostic } from './modules/diagnostics/index';
import { canStartUpdateCheck } from './utils';
import { hasRecentWindowsInstallFailure } from '../../../../modules/windows-installation';
import { shouldCooldownMacDownloadFailure } from './modules/diagnostics/index';
import { checkUpdateDiskSpace } from './modules/disk-space-preflight/index';
import { resolveDefaultCacheDirectory } from './modules/disk-space-preflight/index';
import { isInstallPending } from './utils';
import { utils_initialUpdateState } from './utils';
import { applyUpdateStateChange } from './utils';
import { UpdateInstallCooldown } from './modules/install-cooldown/index';
import { WindowsUpdateNativeDiagnostics } from './modules/native-diagnostics/index';
import { updateCancelledError } from './utils';
import { ElectronUpdateProvider } from './modules/electron-updater/index';
import { CLIENT_NODE_PUBLIC_EXECUTABLE_PATH } from '../../../../consts/identifiers';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../consts/identifiers';
import { UPDATE_FUNNEL } from './consts';
import { funnel_UpdateFunnel as UpdateFunnel } from './modules/funnel/index';
import { UPDATE_DISK_SPACE_PREFLIGHT } from './consts';
import { UPDATE_LOGS } from './consts';
import * as external_node_path_ from 'node:path';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';





















class UpdateShellService extends readonly_events_ReadonlyEvents {
    get logs() {
        return this.getLogs?.();
    }
    async getVersionInfo() {
        return this.provider.getVersionInfo();
    }
    async getUpdateState() {
        return this.resolveState();
    }
    /** Supplies the lifecycle observer with the same reason used by the upgrade funnel. */ getDownloadFailureReason(state) {
        return this.downloadFailureReasons.get(state);
    }
    /** Main-only notification from the current product surface. */ async reportAppReady() {
        if (this.windowsReturnedReportTimer) {
            clearTimeout(this.windowsReturnedReportTimer);
            this.windowsReturnedReportTimer = undefined;
        }
        const funnel = this.funnel;
        const actual = this.provider.getVersionInfo();
        await funnel?.reportAppReady(actual);
        if (process.platform === 'win32' && funnel) {
            this.recordWindowsReturnedSuppressions(funnel, actual);
            this.reportWindowsReturnedUpdates(funnel);
        }
    }
    get returnedSuppression() {
        this.returnedSuppressionStore ??= new ReturnedUpdateSuppressionStore((0,external_node_path_.join)(external_electron_.app.getPath('userData'), 'update-returned-suppression', `${this.logsConfig?.releaseChannel ?? 'default'}.json`));
        return this.returnedSuppressionStore;
    }
    recordWindowsReturnedSuppressions(funnel, actual) {
        for (const observation of funnel.readWindowsReturnedObservations?.() ?? []){
            if (observation.actual_build_role === 'source' && observation.source_version === actual.version && observation.source_build === actual.build) {
                this.returnedSuppression.suppress({
                    version: observation.source_version,
                    build: observation.source_build
                }, {
                    version: observation.target_version,
                    build: observation.target_build
                }, observation.timestamp_ms);
            }
        }
    }
    async reportWindowsReturnedUpdates(funnel) {
        try {
            // The launch observation is durable. Its upload must not delay product readiness.
            await this.logs?.reportReturnedUpdate?.(()=>funnel?.readWindowsReturnedObservations() ?? []);
        } catch  {
        // Delivery is best effort and resumes from the same receipt on a later launch.
        }
    }
    async performUpdateAction({ action }) {
        this.assertAvailable();
        if (this.installRecovery) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'The failed update is being cleared.');
        }
        const state = this.resolveState();
        if (!state.supportedActions.includes(action)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'The requested update action is not available in the current state.');
        }
        if (action === (/* inlined export .UpdateAction.Check */"check")) {
            const trigger = state.status === (/* inlined export .UpdateStatus.Failed */"failed") ? base_UpdateCheckTrigger.ManualRetry : base_UpdateCheckTrigger.Manual;
            this.startUpdateCheck(trigger);
            return;
        }
        if (action === (/* inlined export .UpdateAction.Download */"download")) {
            this.startUpdateDownload();
            return;
        }
        if (action === (/* inlined export .UpdateAction.Restart */"restart")) {
            const restartId = (0,external_node_crypto_.randomUUID)();
            this.restartId = restartId;
            this.reportDiagnostic('restart_requested');
            this.setState({
                downloadProgress: undefined,
                status: (/* inlined export .UpdateStatus.Applying */"applying"),
                supportedActions: []
            });
            const preflight = await this.runDiskSpacePreflight('apply');
            if (this.installRecovery) {
                const error = updateInstallError();
                await this.installRecovery;
                throw interface_error_InterfaceError(error.code, error.message);
            }
            if (!this.started || this.unavailable) {
                return;
            }
            if (this.restartId !== restartId) {
                const error = updateInstallError();
                throw interface_error_InterfaceError(error.code, error.message);
            }
            if (preflight.status === 'insufficient') {
                this.restartId = undefined;
                const error = updateDiskSpaceError(preflight.requiredBytes, preflight.availableBytes);
                const cause = createDiskSpacePreflightError(preflight);
                this.reportDiagnostic('disk_space_preflight_insufficient', cause, {
                    available_bytes: preflight.availableBytes,
                    duration_ms: preflight.durationMs,
                    preflight_phase: 'apply',
                    required_bytes: preflight.requiredBytes,
                    volume_role: preflight.role
                });
                // Keep the downloaded package intact and avoid installation cooldown so the
                // user can free disk space and immediately retry without re-downloading.
                this.setFailure(undefined, error, cause);
                throw interface_error_InterfaceError(error.code, error.message);
            }
            if (preflight.status === 'skipped') {
                this.reportDiagnostic('disk_space_preflight_skipped', preflight.error, {
                    duration_ms: preflight.durationMs,
                    preflight_phase: 'apply',
                    skip_reason: preflight.reason
                });
            }
            if (state.availableUpdate) {
                this.restartJournal?.begin(restartId, state.attempt?.id, state.currentVersion, state.availableUpdate, this.funnelAttempt);
            }
            try {
                const journal = this.restartJournal;
                if (process.platform === 'darwin' && journal) {
                    await this.provider.quitAndInstall((stage)=>journal.mark(stage, undefined, restartId));
                } else {
                    await this.provider.quitAndInstall();
                }
            } catch (cause) {
                this.restartJournal?.mark('failure_at', 'handoff_threw', restartId);
                const error = updateInstallError();
                // The same failure may emit an error and reject after recovery has finished.
                if ((process.platform === 'win32' || process.platform === 'darwin') && (this.restartId === restartId || this.installRecovery)) {
                    await this.recoverInstallFailure(cause);
                } else if (process.platform !== 'win32' && process.platform !== 'darwin') {
                    this.reportDiagnostic('install_failed', cause);
                    this.setFailure(undefined, error, cause);
                }
                throw interface_error_InterfaceError(error.code, error.message);
            }
            return;
        }
        throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'The requested update action is not supported.');
    }
    async requestPresentation() {
        this.emit('presentationRequested', this.resolveState());
    }
    async requestRequiredPresentation() {
        if (this.isPresentationSuppressed()) {
            return;
        }
        this.requiredPresentationActive = true;
        this.emit('presentationRequested', {
            ...this.resolveState(),
            requirement: (/* inlined export .UpdateRequirement.Required */"required")
        });
    }
    setRequirement(requirement) {
        this.requestedRequirement = requirement;
        const effectiveRequirement = this.isPresentationSuppressed() ? (/* inlined export .UpdateRequirement.Optional */"optional") : requirement;
        if (this.resolveState().requirement === effectiveRequirement) {
            return;
        }
        this.setState({
            requirement: effectiveRequirement
        });
    }
    isManualCheckAttempt() {
        const trigger = this.attempt?.trigger;
        return trigger === base_UpdateCheckTrigger.Manual || trigger === base_UpdateCheckTrigger.ManualRetry;
    }
    isPresentationSuppressed() {
        const state = this.resolveState();
        if (this.installCooldown.getRetryAfter(state.availableUpdate?.build) !== undefined) {
            return true;
        }
        if (this.isManualCheckAttempt()) {
            return false;
        }
        if (state.availableUpdate) {
            return this.returnedSuppression.isSuppressed(state.availableUpdate);
        }
        return this.returnedSuppression.hasSuppressionForSource(state.currentVersion);
    }
    canQuitForRequiredUpdate() {
        return this.requiredPresentationActive || this.resolveState().requirement === (/* inlined export .UpdateRequirement.Required */"required");
    }
    start() {
        this.assertAvailable();
        if (this.started) {
            return;
        }
        this.started = true;
        this.lifecycle += 1;
        if (process.platform === 'darwin' || process.platform === 'win32' || process.platform === 'linux') {
            this.restartJournal ??= new UpdateRestartJournal(external_electron_.app, this.publicExecutablePath, this.logsConfig?.releaseChannel ?? 'default');
            this.observeRestartAtLaunch();
        }
        this.reportNativeDiagnostics('startup');
        this.funnel?.recover();
        if (!this.provider.isSupported()) {
            return;
        }
        try {
            this.provider.start(this.providerCallbacks);
        } catch (error) {
            this.started = false;
            this.lifecycle += 1;
            throw error;
        }
        this.setState({
            supportedActions: activeUpdateActions(this.resolveState().status)
        });
        this.startupTimer = setTimeout(()=>{
            this.checkForUpdatesIfIdle(base_UpdateCheckTrigger.ScheduledStartup);
        }, (/* inlined export .UPDATE_STARTUP_DELAY_MS */30000));
        this.interval = setInterval(()=>{
            this.checkForUpdatesIfIdle(base_UpdateCheckTrigger.ScheduledInterval);
        }, UPDATE_CHECK_INTERVAL_MS);
        this.scheduleCooldownCheck();
    }
    observeRestartAtLaunch() {
        try {
            const currentVersion = this.provider.getVersionInfo();
            this.returnedSuppression.pruneUpgraded(currentVersion);
            const returned = this.restartJournal?.reconcileDetailed(currentVersion);
            if (returned) {
                this.returnedSuppression.suppress(returned.source, returned.target, returned.observedAt);
                this.reportDiagnostic('returned_to_source', undefined, {
                    restart_id: returned.restartId,
                    ...returned.upgradeFunnelId ? {
                        upgrade_funnel_id: returned.upgradeFunnelId
                    } : {},
                    source_version: returned.source.version,
                    source_build: returned.source.build,
                    target_version: returned.target.version,
                    target_build: returned.target.build,
                    proactive_suppressed: true
                });
            }
            if (process.platform === 'win32') {
                if (this.funnel) {
                    this.recordWindowsReturnedSuppressions(this.funnel, currentVersion);
                }
                if (returned) {
                    if (!returned.upgradeFunnelId || !this.funnel) {
                        void this.reportWindowsReturnedUpdates(this.funnel);
                    } else {
                        // Give reportAppReady a brief window to attach Windows native upgrade
                        // diagnostics before falling back to reporting from the restart journal.
                        this.windowsReturnedReportTimer = setTimeout(()=>{
                            this.windowsReturnedReportTimer = undefined;
                            void this.reportWindowsReturnedUpdates(this.funnel);
                        }, 15000);
                        this.windowsReturnedReportTimer.unref();
                    }
                }
                return;
            }
            void this.reportNonWindowsReturnedUpdate();
        } catch  {
        // Reconciliation and optional reporting must never block adapter startup.
        }
    }
    async reportNonWindowsReturnedUpdate() {
        try {
            await this.logs?.reportReturnedUpdate?.();
        } catch  {
        // Delivery is best effort and resumes from the same receipt on a later launch.
        }
    }
    async disableForLaunchFailure() {
        this.unavailable = true;
        this.lifecycle += 1;
        if (this.started) {
            await this.stop();
        } else {
            await this.provider.stop();
        }
        this.setState({
            error: {
                code: base_InterfaceErrorCode.Unavailable,
                message: 'Application updates are unavailable this session.'
            },
            failurePhase: undefined,
            status: (/* inlined export .UpdateStatus.Failed */"failed"),
            supportedActions: []
        });
    }
    assertAvailable() {
        if (this.unavailable) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'Application updates are unavailable this session.');
        }
    }
    stop(forDataReset = false) {
        // Normal adapter shutdown starts at before-quit; keep observing through quit.
        if (forDataReset) {
            this.restartJournal?.detach();
        }
        if (this.windowsReturnedReportTimer) {
            clearTimeout(this.windowsReturnedReportTimer);
            this.windowsReturnedReportTimer = undefined;
        }
        if (this.cooldownTimer) {
            clearTimeout(this.cooldownTimer);
            this.cooldownTimer = undefined;
        }
        if (forDataReset && this.funnelAttempt && this.resolveState().status !== (/* inlined export .UpdateStatus.Applying */"applying")) {
            this.funnel?.finish(this.funnelAttempt, 'cancelled', 'download', 'local_data_reset');
            this.funnelAttempt = undefined;
        }
        if (!this.started) {
            if (forDataReset) {
                return this.provider.stop(true);
            }
            return;
        }
        if (this.startupTimer) {
            clearTimeout(this.startupTimer);
            this.startupTimer = undefined;
        }
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = undefined;
        }
        this.lifecycle += 1;
        this.checkResult = undefined;
        this.downloadResult = undefined;
        this.requiredPresentationActive = false;
        this.started = false;
        try {
            return this.provider.stop(forDataReset);
        } finally{
            this.lastPublishedDownloadProgress = undefined;
            if (this.state) {
                this.setState({
                    supportedActions: []
                });
            }
        }
    }
    setFailure(failurePhase, error, cause) {
        const state = this.resolveState();
        const cancelled = error?.code === base_InterfaceErrorCode.Cancelled;
        const downloadReason = cancelled ? undefined : downloadFailureReason(state.status, cause);
        const resolvedError = error ?? (downloadReason === 'download_disk_full' || downloadReason === 'install_disk_full' ? updateDiskSpaceError() : undefined);
        const change = updateFailureChange(state, failurePhase, resolvedError);
        if (change) {
            const excludeDownload = downloadReason === 'download_failed';
            if (excludeDownload) {
                this.reportDownloadDiagnostic(state);
            }
            if (this.funnelAttempt && (state.status === (/* inlined export .UpdateStatus.Downloading */"downloading") || state.status === (/* inlined export .UpdateStatus.Ready */"ready") || state.status === (/* inlined export .UpdateStatus.Applying */"applying"))) {
                this.funnel?.finish(this.funnelAttempt, excludeDownload ? 'excluded' : cancelled ? 'cancelled' : 'failure', state.status, downloadReason ?? change.error?.code);
                this.funnelAttempt = undefined;
            }
            this.setState(change, downloadReason);
        }
    }
    async recoverInstallFailure(cause) {
        if (this.installRecovery) {
            await this.installRecovery;
            return;
        }
        const recovery = this.performInstallRecovery(cause);
        this.installRecovery = recovery;
        try {
            await recovery;
        } finally{
            if (this.installRecovery === recovery) {
                this.installRecovery = undefined;
            }
        }
    }
    async performInstallRecovery(cause) {
        const state = this.resolveState();
        const target = state.availableUpdate;
        const attemptId = state.attempt?.id ?? this.restartId ?? (0,external_node_crypto_.randomUUID)();
        // This enters the provider synchronously, disabling automatic installation
        // before any diagnostic disk IO or UI notification can delay recovery.
        const cleanup = this.resetFailedProvider();
        this.reportDiagnostic('install_failed', cause);
        this.reportNativeDiagnostics('install_failed');
        if (target) {
            try {
                this.installCooldown.block(target.build);
            } catch (error) {
                // The in-memory block still applies if this profile cannot be persisted.
                await this.reportDiagnostic('install_cooldown_persist_failed', error);
            }
        }
        this.setFailure(undefined, updateInstallError(), cause);
        this.emit('installationFailed', {
            attemptId,
            targetBuild: target?.build ?? ''
        });
        try {
            const result = await cleanup;
            if ('error' in result) {
                throw result.error;
            }
            await this.reportDiagnostic('install_state_cleared', undefined, {
                retry_after: target ? this.installCooldown.getRetryAfter(target.build) : undefined
            });
        } catch (error) {
            await this.reportDiagnostic('install_state_cleanup_failed', error);
        } finally{
            this.checkToken += 1;
            this.downloadToken += 1;
            this.checkResult = undefined;
            this.downloadResult = undefined;
            this.attempt = undefined;
            this.funnelAttempt = undefined;
            this.restartId = undefined;
            this.lastPublishedDownloadProgress = undefined;
            this.requiredPresentationActive = false;
            this.provider.setInstallHandoff(undefined);
            this.setState({
                attempt: undefined,
                availableUpdate: undefined,
                downloadProgress: undefined,
                error: undefined,
                failurePhase: undefined,
                requirement: (/* inlined export .UpdateRequirement.Optional */"optional"),
                status: (/* inlined export .UpdateStatus.Idle */"idle"),
                supportedActions: this.started && !this.unavailable ? [
                    (/* inlined export .UpdateAction.Check */"check")
                ] : []
            });
            this.scheduleCooldownCheck();
        }
    }
    async resetFailedProvider() {
        try {
            await this.provider.resetAfterInstallFailure();
            return {};
        } catch (error) {
            return {
                error
            };
        }
    }
    scheduleCooldownCheck() {
        if (this.cooldownTimer) {
            clearTimeout(this.cooldownTimer);
            this.cooldownTimer = undefined;
        }
        const retryAfter = this.installCooldown.getRetryAfter();
        if (!this.started || retryAfter === undefined) {
            return;
        }
        this.cooldownTimer = setTimeout(()=>{
            this.cooldownTimer = undefined;
            this.checkForUpdatesIfIdle(base_UpdateCheckTrigger.ScheduledInterval);
        }, Math.max(1, retryAfter - Date.now()));
    }
    async reportDownloadDiagnostic(state, retry) {
        const attemptId = this.funnelAttempt ?? state.attempt?.id;
        const target = state.availableUpdate;
        try {
            await this.logs?.pushAnonymous({
                id: retry ? 'desktop_update_download_retry_v2' : 'desktop_update_download_failed_v2',
                issue: retry === undefined && shouldReportUpdateFailureIssue(state, (/* inlined export .UpdateStatus.Downloading */"downloading"), 'download_failed'),
                level: retry ? base_LogLevel.Info : base_LogLevel.Warning,
                target: [
                    (/* inlined export .PushTarget.File */"file"),
                    (/* inlined export .PushTarget.Sentry */"sentry")
                ],
                payload: {
                    operation_kind: 'upgrade',
                    phase: (/* inlined export .UpdateStatus.Downloading */"downloading"),
                    report_kind: 'download',
                    reason_code: retry?.reasonCode ?? 'download_failed',
                    source_build: state.currentVersion.build,
                    source_version: state.currentVersion.version,
                    ...attemptId ? {
                        attempt_id: attemptId
                    } : {},
                    ...target ? {
                        target_build: target.build,
                        target_version: target.version
                    } : {},
                    ...retry ? {
                        retry: retry.retry,
                        delay_ms: retry.delayMs,
                        range_start: retry.rangeStart,
                        range_end: retry.rangeEnd
                    } : {}
                }
            });
        } catch  {
        // Download progress and its terminal state are independent of telemetry delivery.
        }
    }
    async reportDiagnostic(stage, error, detail = {}) {
        let persisted = false;
        const correlation = `${this.attempt?.id ?? 'startup'}:${this.restartId ?? ''}`;
        if (this.diagnosticCount >= 32) {
            return;
        }
        if (error !== null && typeof error === 'object') {
            if (this.reportedErrors.get(error) === correlation && stage !== 'install_failed') {
                return;
            }
            this.reportedErrors.set(error, correlation);
        }
        this.diagnosticCount += 1;
        try {
            const state = this.resolveState();
            const target = state.availableUpdate;
            const diagnostic = error === undefined ? undefined : updateErrorDiagnostic(error);
            const payload = {
                diagnostic_schema: 1,
                operation_kind: 'upgrade',
                report_kind: 'diagnostic',
                phase: state.status,
                stage,
                source_build: state.currentVersion.build,
                source_version: state.currentVersion.version,
                ...state.attempt ? {
                    attempt_id: state.attempt.id
                } : {},
                ...this.funnelAttempt ? {
                    upgrade_funnel_id: this.funnelAttempt
                } : {},
                ...this.restartId ? {
                    restart_id: this.restartId
                } : {},
                ...target ? {
                    target_build: target.build,
                    target_version: target.version
                } : {},
                ...diagnostic === undefined ? {} : {
                    error: diagnostic
                },
                ...typeof diagnostic?.code === 'string' ? {
                    reason_code: diagnostic.code
                } : {}
            };
            for (const [key, value] of Object.entries(detail)){
                if (value !== undefined) {
                    payload[key] = value;
                }
            }
            const params = {
                id: 'desktop_update_diagnostic_v2',
                issue: false,
                level: error === undefined ? base_LogLevel.Info : base_LogLevel.Warning,
                payload
            };
            const logs = this.logs;
            if (logs) {
                await logs.pushAnonymous({
                    ...params,
                    target: [
                        (/* inlined export .PushTarget.File */"file")
                    ]
                });
                await logs.flushLocalDiagnostics();
                persisted = true;
                this.reportDiagnosticRemote(params);
            }
        } catch  {
        // Diagnosis must not block a valid update or replace the original failure.
        } finally{
            if (!persisted && correlation === `${this.attempt?.id ?? 'startup'}:${this.restartId ?? ''}`) {
                this.diagnosticCount = Math.max(0, this.diagnosticCount - 1);
            }
            if (!persisted && error !== null && typeof error === 'object' && this.reportedErrors.get(error) === correlation) {
                this.reportedErrors.delete(error);
            }
        }
    }
    async reportNativeDiagnostics(trigger) {
        try {
            const logs = this.logs;
            if (!logs) {
                return;
            }
            for (const snapshot of this.nativeDiagnostics.collect(this.publicExecutablePath)){
                const params = {
                    id: 'desktop_update_native_diagnostic_v2',
                    issue: false,
                    level: base_LogLevel.Info,
                    payload: {
                        ...snapshot,
                        report_kind: 'diagnostic',
                        collection_trigger: trigger
                    }
                };
                await logs.pushAnonymous({
                    ...params,
                    target: [
                        (/* inlined export .PushTarget.File */"file")
                    ]
                });
                await logs.flushLocalDiagnostics();
                this.nativeDiagnostics.acknowledge(snapshot);
                this.reportDiagnosticRemote(params);
            }
        } catch  {
        // Reading and preserving native diagnostics must never interrupt updates.
        }
    }
    async reportDiagnosticRemote(params) {
        try {
            await this.logs?.pushAnonymousRemoteDiagnostics({
                ...params,
                target: [
                    (/* inlined export .PushTarget.Sentry */"sentry")
                ]
            });
        } catch  {
        // The Admin-accessible local copy is independent of remote delivery.
        }
    }
    startUpdateCheck(trigger) {
        if (this.checkResult || this.installRecovery) {
            return;
        }
        if (!this.started || !this.provider.isSupported()) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Application updates are not available in this build.');
        }
        const startedAt = Date.now();
        this.restartId = undefined;
        this.diagnosticCount = 0;
        this.attempt = {
            id: (0,external_node_crypto_.randomUUID)(),
            phaseStartedAt: startedAt,
            startedAt,
            trigger
        };
        const lifecycle = this.lifecycle;
        const token = this.checkToken += 1;
        const checkResult = this.performTrackedCheck(this.provider, lifecycle, token);
        this.checkResult = checkResult;
    }
    checkForUpdatesIfIdle(trigger) {
        const status = this.resolveState().status;
        if (!canStartUpdateCheck(status)) {
            return;
        }
        try {
            this.startUpdateCheck(trigger);
        } catch  {
        // Scheduled checks have no caller and publish operational failures through update state.
        }
    }
    async performTrackedCheck(provider, lifecycle, token) {
        try {
            await this.performCheck(provider, lifecycle);
        } finally{
            if (this.checkToken === token) {
                this.checkResult = undefined;
            }
        }
    }
    async performCheck(provider, lifecycle) {
        this.lastPublishedDownloadProgress = undefined;
        this.setState({
            downloadProgress: undefined,
            error: undefined,
            status: (/* inlined export .UpdateStatus.Checking */"checking"),
            supportedActions: []
        });
        try {
            const result = await provider.checkForUpdates();
            if (!this.isActiveProvider(provider, lifecycle)) {
                return;
            }
            if (!result?.updateAvailable) {
                this.onUpdateNotAvailable();
                return;
            }
            // Leave this attempt idle so a manual check can immediately retry it. Do not
            // stage a download: electron-updater would otherwise reinstall it on quit.
            if (this.deferFailedBuild(result.availableUpdate)) {
                this.checkResult = undefined;
                this.setState({
                    availableUpdate: undefined,
                    requirement: this.installCooldown.getRetryAfter(result.availableUpdate.build) !== undefined || this.returnedSuppression.isSuppressed(result.availableUpdate) ? (/* inlined export .UpdateRequirement.Optional */"optional") : this.requestedRequirement,
                    status: (/* inlined export .UpdateStatus.Idle */"idle"),
                    supportedActions: [
                        (/* inlined export .UpdateAction.Check */"check")
                    ]
                });
                return;
            }
            if (this.attempt && result.targetPackageBytes !== undefined) {
                this.attempt = {
                    ...this.attempt,
                    targetPackageBytes: result.targetPackageBytes
                };
            }
            const state = this.resolveState();
            const availableUpdateAlreadyPublished = state.status === (/* inlined export .UpdateStatus.Available */"available") && state.availableUpdate?.version === result.availableUpdate.version && state.availableUpdate.build === result.availableUpdate.build;
            if (!availableUpdateAlreadyPublished) {
                this.onUpdateAvailable(result.availableUpdate);
            }
            this.startUpdateDownload();
        } catch (error) {
            if (!this.isActiveProvider(provider, lifecycle)) {
                return;
            }
            this.reportDiagnostic('check_failed', error);
            this.setFailure((/* inlined export .UpdateFailurePhase.Checking */"checking"));
        }
    }
    deferFailedBuild(target) {
        if (this.installCooldown.getRetryAfter(target.build) !== undefined) {
            this.reportDiagnostic('install_version_suppressed', undefined, {
                target_build: target.build,
                retry_after: this.installCooldown.getRetryAfter(target.build)
            });
            return true;
        }
        const trigger = this.attempt?.trigger;
        const isScheduled = trigger === base_UpdateCheckTrigger.ScheduledInterval || trigger === base_UpdateCheckTrigger.ScheduledStartup;
        if (isScheduled && this.returnedSuppression.isSuppressed(target)) {
            if (this.lastReturnedSuppressedAttemptId !== this.attempt?.id) {
                this.lastReturnedSuppressedAttemptId = this.attempt?.id;
                this.reportDiagnostic('returned_update_suppressed', undefined, {
                    target_version: target.version,
                    target_build: target.build
                });
            }
            return true;
        }
        return isScheduled && this.resolveState().requirement !== (/* inlined export .UpdateRequirement.Required */"required") && hasRecentWindowsInstallFailure(target.build, this.publicExecutablePath);
    }
    startUpdateDownload() {
        if (this.downloadResult) {
            return;
        }
        if (!this.started || !this.provider.isSupported()) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unsupported, 'Application updates are not available in this build.');
        }
        const lifecycle = this.lifecycle;
        const token = this.downloadToken += 1;
        const result = this.performTrackedDownload(this.provider, lifecycle, token);
        this.downloadResult = result;
    }
    async performTrackedDownload(provider, lifecycle, token) {
        try {
            await this.performDownload(provider, lifecycle);
        } finally{
            if (this.downloadToken === token) {
                this.downloadResult = undefined;
            }
        }
    }
    async performDownload(provider, lifecycle) {
        const { availableUpdate, currentVersion } = this.resolveState();
        if (availableUpdate) {
            const attempt = this.funnel?.start(currentVersion, availableUpdate, this.attempt?.trigger);
            const attemptId = this.attempt?.id;
            this.funnelAttempt = attempt;
            if (this.funnel || this.restartJournal) {
                provider.setInstallHandoff(()=>{
                    this.restartJournal?.beginIfNeeded(attemptId, currentVersion, availableUpdate, attempt);
                    return attempt ? this.funnel?.beginApply?.(attempt) : undefined;
                });
            }
        }
        if (this.attempt && this.attempt.downloadStartedAt === undefined) {
            this.attempt = {
                ...this.attempt,
                downloadStartedAt: Date.now()
            };
        }
        const preflight = await this.runDiskSpacePreflight('download');
        if (!this.isActiveProvider(provider, lifecycle) || this.isInstallPending()) {
            return;
        }
        this.setState({
            downloadProgress: {
                percent: 0
            },
            error: undefined,
            status: (/* inlined export .UpdateStatus.Downloading */"downloading"),
            supportedActions: []
        });
        if (preflight.status === 'insufficient') {
            const error = updateDiskSpaceError(preflight.requiredBytes, preflight.availableBytes);
            const cause = createDiskSpacePreflightError(preflight);
            this.reportDiagnostic('disk_space_preflight_insufficient', cause, {
                available_bytes: preflight.availableBytes,
                duration_ms: preflight.durationMs,
                preflight_phase: 'download',
                required_bytes: preflight.requiredBytes,
                volume_role: preflight.role
            });
            this.setFailure((/* inlined export .UpdateFailurePhase.Downloading */"downloading"), error, cause);
            return;
        }
        if (preflight.status === 'skipped') {
            this.reportDiagnostic('disk_space_preflight_skipped', preflight.error, {
                duration_ms: preflight.durationMs,
                preflight_phase: 'download',
                skip_reason: preflight.reason
            });
        }
        try {
            await provider.downloadUpdate();
            if (!this.isActiveProvider(provider, lifecycle) || this.isInstallPending()) {
                return;
            }
            this.setState({
                availableUpdate,
                downloadProgress: undefined,
                error: undefined,
                status: (/* inlined export .UpdateStatus.Ready */"ready"),
                supportedActions: [
                    (/* inlined export .UpdateAction.Restart */"restart")
                ]
            });
        } catch (error) {
            if (this.isActiveProvider(provider, lifecycle)) {
                this.reportDiagnostic('download_failed', error);
                if (process.platform === 'darwin' && availableUpdate && shouldCooldownMacDownloadFailure(error)) {
                    try {
                        this.installCooldown.block(availableUpdate.build);
                    } catch (cooldownError) {
                        await this.reportDiagnostic('install_cooldown_persist_failed', cooldownError);
                    }
                    this.scheduleCooldownCheck();
                }
                this.setFailure((/* inlined export .UpdateFailurePhase.Downloading */"downloading"), undefined, error);
            }
        }
    }
    async runDiskSpacePreflight(phase) {
        const checker = this.diskSpacePreflight ?? checkUpdateDiskSpace;
        try {
            const installPath = this.publicExecutablePath ? (0,external_node_path_.dirname)(this.publicExecutablePath) : (0,external_node_path_.dirname)(process.execPath);
            const cachePath = resolveDefaultCacheDirectory(()=>external_electron_.app.getPath('temp'));
            return await checker({
                cachePath,
                installPath,
                phase,
                targetPackageBytes: this.attempt?.targetPackageBytes
            });
        } catch (error) {
            // Fail-open guarantee: an unexpected preflight exception must never block updates.
            return {
                durationMs: 0,
                error,
                reason: 'error',
                status: 'skipped'
            };
        }
    }
    isActiveProvider(provider, lifecycle) {
        return this.started && this.provider === provider && this.lifecycle === lifecycle;
    }
    isInstallPending() {
        return isInstallPending(this.resolveState().status);
    }
    resolveState() {
        if (this.state) {
            return this.state;
        }
        this.state = utils_initialUpdateState(this.provider.getVersionInfo(), this.provider.isSupported());
        return this.state;
    }
    downloadProgressMatches(current, next) {
        return current?.percent === next.percent;
    }
    setState(change, downloadReason) {
        const currentState = this.resolveState();
        const nextStatus = change.status ?? currentState.status;
        if (this.attempt && nextStatus !== currentState.status) {
            this.attempt = {
                ...this.attempt,
                phaseStartedAt: Date.now()
            };
        }
        const nextState = applyUpdateStateChange(currentState, {
            ...change,
            ...this.attempt ? {
                attempt: this.attempt
            } : {}
        });
        if (downloadReason !== undefined) {
            this.downloadFailureReasons.set(nextState, downloadReason);
        }
        this.state = nextState;
        this.emit('stateChanged', nextState);
    }
    constructor(...args){
        super(...args), this.checkToken = 0, this.downloadToken = 0, this.lifecycle = 0, this.requiredPresentationActive = false, this.requestedRequirement = (/* inlined export .UpdateRequirement.Optional */"optional"), this.started = false, this.unavailable = false, this.installCooldown = new UpdateInstallCooldown(()=>(0,external_node_path_.join)(external_electron_.app.getPath('userData'), 'update-install-failure', this.logsConfig?.releaseChannel ?? 'default', 'cooldown.json')), this.reportedErrors = new WeakMap(), this.diagnosticCount = 0, this.nativeDiagnostics = new WindowsUpdateNativeDiagnostics(), this.downloadFailureReasons = new WeakMap(), this.providerCallbacks = {
            onAvailable: (availableUpdate)=>{
                if (this.unavailable) {
                    return;
                }
                if (!this.deferFailedBuild(availableUpdate)) {
                    this.onUpdateAvailable(availableUpdate);
                }
            },
            onCancelled: ()=>{
                if (this.unavailable) {
                    return;
                }
                this.onUpdateCancelled();
            },
            onChecking: ()=>{
                if (this.unavailable) {
                    return;
                }
                this.onCheckingForUpdate();
            },
            onDownloadRetry: (retry)=>{
                if (this.unavailable) {
                    return;
                }
                const state = this.resolveState();
                if (state.status === (/* inlined export .UpdateStatus.Downloading */"downloading")) {
                    this.reportDownloadDiagnostic(state, retry);
                }
            },
            onError: (error)=>{
                if (this.unavailable) {
                    return;
                }
                if (this.restartJournal && this.resolveState().status === (/* inlined export .UpdateStatus.Applying */"applying")) {
                    this.restartJournal.mark('failure_at', 'provider_error');
                }
                if (error !== undefined) {
                    this.reportDiagnostic('provider_error', error);
                }
                if ((process.platform === 'win32' || process.platform === 'darwin') && (this.installRecovery || this.resolveState().status === (/* inlined export .UpdateStatus.Applying */"applying"))) {
                    this.recoverInstallFailure(error);
                    return;
                }
                this.setFailure(undefined, undefined, error);
            },
            onInstallDiagnostic: ({ error, stage, ...detail })=>{
                return this.reportDiagnostic(`installer_${stage}`, error, detail);
            },
            onNotAvailable: ()=>{
                if (this.unavailable) {
                    return;
                }
                this.onUpdateNotAvailable();
            },
            onProgress: (progress)=>{
                if (this.unavailable) {
                    return;
                }
                this.onDownloadProgress(progress);
            }
        }, this.onCheckingForUpdate = ()=>{
            if (this.isInstallPending()) {
                return;
            }
            this.lastPublishedDownloadProgress = undefined;
            this.setState({
                downloadProgress: undefined,
                status: (/* inlined export .UpdateStatus.Checking */"checking"),
                supportedActions: []
            });
        }, this.onUpdateAvailable = (availableUpdate)=>{
            if (this.isInstallPending()) {
                return;
            }
            this.setState({
                availableUpdate,
                downloadProgress: undefined,
                error: undefined,
                requirement: this.requestedRequirement,
                status: (/* inlined export .UpdateStatus.Available */"available"),
                supportedActions: [
                    (/* inlined export .UpdateAction.Download */"download")
                ]
            });
        }, this.onDownloadProgress = (progress)=>{
            const status = this.resolveState().status;
            if (status !== (/* inlined export .UpdateStatus.Available */"available") && status !== (/* inlined export .UpdateStatus.Downloading */"downloading")) {
                return;
            }
            const normalizedProgress = {
                ...this.lastPublishedDownloadProgress,
                ...progress,
                percent: Math.round(progress.percent)
            };
            if (status === (/* inlined export .UpdateStatus.Downloading */"downloading") && this.downloadProgressMatches(this.lastPublishedDownloadProgress, normalizedProgress)) {
                return;
            }
            this.lastPublishedDownloadProgress = normalizedProgress;
            this.setState({
                downloadProgress: normalizedProgress,
                status: (/* inlined export .UpdateStatus.Downloading */"downloading"),
                supportedActions: []
            });
        }, this.onUpdateNotAvailable = ()=>{
            if (this.isInstallPending()) {
                return;
            }
            this.setState({
                availableUpdate: undefined,
                downloadProgress: undefined,
                error: undefined,
                status: (/* inlined export .UpdateStatus.UpToDate */"up-to-date"),
                supportedActions: [
                    (/* inlined export .UpdateAction.Check */"check")
                ]
            });
        }, this.onUpdateCancelled = ()=>{
            this.setFailure((/* inlined export .UpdateFailurePhase.Downloading */"downloading"), updateCancelledError());
        };
    }
}
__decorate([
    inject(ElectronUpdateProvider),
    __metadata("design:type", typeof ElectronUpdateProvider === "undefined" ? Object : ElectronUpdateProvider)
], UpdateShellService.prototype, "provider", void 0);
__decorate([
    inject(CLIENT_NODE_PUBLIC_EXECUTABLE_PATH),
    __metadata("design:type", String)
], UpdateShellService.prototype, "publicExecutablePath", void 0);
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], UpdateShellService.prototype, "logsConfig", void 0);
__decorate([
    inject(UPDATE_FUNNEL),
    optional_optional(),
    __metadata("design:type", typeof UpdateFunnel === "undefined" ? Object : UpdateFunnel)
], UpdateShellService.prototype, "funnel", void 0);
__decorate([
    inject(UPDATE_DISK_SPACE_PREFLIGHT),
    optional_optional(),
    __metadata("design:type", typeof DiskSpacePreflightChecker === "undefined" ? Object : DiskSpacePreflightChecker)
], UpdateShellService.prototype, "diskSpacePreflight", void 0);
__decorate([
    inject(UPDATE_LOGS),
    optional_optional(),
    __metadata("design:type", Function)
], UpdateShellService.prototype, "getLogs", void 0);
UpdateShellService = __decorate([
    injectable()
], UpdateShellService);

;

export { UpdateShellService };
