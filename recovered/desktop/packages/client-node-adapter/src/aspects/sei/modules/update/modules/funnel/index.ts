import { UpdateReceiptStore } from './store';
import { isUpdateVersion } from './store';
import { base_UpdateCheckTrigger } from '../../../../../../../../platform-interface/contract/base';
import { windowsProcessIdentity } from './windows';
import { windowsInstallRootHash } from './windows';
import { readWindowsUpdateState } from './windows';
import { windowsRuntimeIdentity } from './windows';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { installationPathHash } from './store';
import { snapshotMacShipItLogs } from './macos';
import { readMacShipItOutcome } from './macos';
import { consumeWindowsUpgradeLaunchId } from './windows';
import { UPDATE_LOGS } from '../../consts';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { CLIENT_NODE_PUBLIC_EXECUTABLE_PATH } from '../../../../../../consts/identifiers';
import * as external_node_path_ from 'node:path';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_timers_promises_namespaceObject from 'node:timers/promises';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















const OBSERVATION_MS = 72 * 60 * 60 * 1000;
const funnel_RETENTION_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_RECEIPTS = 64;
// The native trial can wait 90 seconds for the target window before committing.
const WINDOWS_COMMIT_OBSERVATION_MS = 120000;
const WINDOWS_COMMIT_POLL_MS = 250;
const WINDOWS_COMMIT_INITIAL_PROBES = 4;
const funnel_sameVersion = (a, b)=>a.build === b.build && a.version === b.version;
class funnel_UpdateFunnel {
    get logs() {
        return this.getLogs();
    }
    get store() {
        this.receiptStore ??= new UpdateReceiptStore((0,external_node_path_.join)(external_electron_.app.getPath('userData'), 'update-funnel', this.logsConfig.releaseChannel ?? 'default'));
        return this.receiptStore;
    }
    start(source, target, trigger) {
        if (!isUpdateVersion(source) || !isUpdateVersion(target) || funnel_sameVersion(source, target)) {
            return undefined;
        }
        try {
            const now = Date.now();
            const receipts = this.prune(now);
            const resumable = receipts.find((receipt)=>!receipt.outcome && !receipt.applying && now - receipt.startedAt <= OBSERVATION_MS && funnel_sameVersion(source, receipt.source) && funnel_sameVersion(target, receipt.target));
            if (resumable && trigger !== base_UpdateCheckTrigger.ManualRetry) {
                this.flush();
                return resumable.id;
            }
            if (receipts.length >= MAX_RECEIPTS) {
                this.flush();
                return undefined;
            }
            const receipt = {
                schema: 1,
                id: (0,external_node_crypto_.randomUUID)(),
                startedAt: now,
                source,
                target,
                trigger,
                applying: false,
                startDelivered: false
            };
            if (!this.store.write(receipt)) {
                return undefined;
            }
            for (const previous of receipts){
                if (!previous.outcome && !previous.applying && funnel_sameVersion(source, previous.source)) {
                    this.finish(previous.id, 'cancelled', 'download', 'superseded');
                }
            }
            this.flush();
            return receipt.id;
        } catch  {
            // A local telemetry failure cannot cancel the update.
            return undefined;
        }
    }
    beginApply(id) {
        try {
            const receipt = this.store.read(id);
            const appliedAt = Date.now();
            if (!receipt || receipt.outcome || appliedAt - receipt.startedAt > OBSERVATION_MS) {
                return undefined;
            }
            if (!receipt.applying) {
                const macShipIt = process.platform === 'darwin' && appliedAt >= receipt.startedAt ? this.snapshotMacShipIt(appliedAt) : undefined;
                if (!this.store.write({
                    ...receipt,
                    applying: true,
                    macShipIt,
                    ...process.platform === 'win32' && appliedAt >= receipt.startedAt ? {
                        windowsAppliedAt: appliedAt,
                        windowsApplyingProcess: windowsProcessIdentity(),
                        windowsInstallRootHash: windowsInstallRootHash(process.execPath)
                    } : {}
                })) {
                    return undefined;
                }
                if (process.platform === 'darwin') {
                    // Once another apply begins, later native records cannot belong to earlier receipts.
                    for (const previous of this.store.list()){
                        if (previous.id !== id && previous.macShipIt && !previous.outcome) {
                            this.store.write({
                                ...previous,
                                macShipIt: undefined
                            });
                        }
                    }
                }
            }
            return id;
        } catch  {
            return undefined;
        }
    }
    finish(id, result, phase, reason, actualBuild, observedAt = Date.now()) {
        try {
            const receipt = this.store.read(id);
            if (!receipt || receipt.outcome) {
                return;
            }
            if (this.store.write({
                ...receipt,
                outcome: {
                    result,
                    finishedAt: Math.max(observedAt, receipt.startedAt),
                    phase,
                    reason,
                    actualBuild
                }
            })) {
                this.flush();
            }
        } catch  {
        // The updater can still complete when the receipt is unavailable.
        }
    }
    recover() {
        try {
            for (const receipt of this.prune(Date.now())){
                if (!receipt.outcome && receipt.applying && process.platform === 'win32' && readWindowsUpdateState(receipt, this.publicExecutable) === 'failure') {
                    this.finish(receipt.id, 'failure', 'applying', 'native_update_failed');
                }
            }
            this.flush();
        } catch  {
        // Recovery is independent of app launch.
        }
    }
    readWindowsReturnedObservations() {
        if (process.platform !== 'win32') {
            return [];
        }
        try {
            return this.store.windowsReturned.read();
        } catch  {
            return [];
        }
    }
    getWindowsUpgradeRuntimeObservation() {
        return this.persistedWindowsObservation;
    }
    async reportAppReady(actual) {
        try {
            const readyAt = Date.now();
            const receipts = this.prune(readyAt).reverse();
            const readyReceipts = receipts.filter((receipt)=>!receipt.outcome && receipt.applying && readyAt >= receipt.startedAt && readyAt - receipt.startedAt <= OBSERVATION_MS && funnel_sameVersion(actual, receipt.target));
            if (process.platform === 'win32') {
                this.windowsRuntimeObservation ??= this.observeWindowsRuntime(receipts, actual, readyAt);
                await this.windowsRuntimeObservation;
                if (readyReceipts.length > 0) {
                    this.windowsCommitObservation ??= this.reportWindowsReady(readyReceipts, actual.build, readyAt);
                } else {
                    this.flush();
                }
                return;
            }
            if (process.platform === 'darwin') {
                this.macShipItObservation ??= this.observeMacShipIt(receipts, actual, readyAt);
                await this.macShipItObservation;
            }
            const receipt = readyReceipts[0];
            if (!receipt) {
                this.flush();
                return;
            }
            this.finish(receipt.id, 'success', 'app_ready', undefined, actual.build, readyAt);
        } catch  {
        // The app is already usable; reporting is best effort.
        }
    }
    async observeWindowsRuntime(receipts, actual, now) {
        try {
            // Completed KPI receipts may already have been delivered during startup recovery.
            const last = this.store.readLastWindowsApply();
            const candidates = [
                ...receipts,
                ...last && !receipts.some(({ id })=>id === last.id) ? [
                    last
                ] : []
            ].filter((candidate)=>{
                const age = now - (candidate.windowsAppliedAt ?? candidate.startedAt);
                return candidate.applying && age >= 0 && age <= OBSERVATION_MS && (funnel_sameVersion(actual, candidate.source) || funnel_sameVersion(actual, candidate.target));
            });
            const explicit = candidates.find(({ id })=>id === this.windowsLaunchId);
            let receipt = explicit;
            if (!this.windowsLaunchId) {
                const matches = candidates.length <= 1 ? candidates : candidates.filter((candidate)=>funnel_sameVersion(actual, candidate.target) && readWindowsUpdateState(candidate, this.publicExecutable) === 'committed');
                receipt = matches.length === 1 ? matches[0] : undefined;
            }
            if (!receipt || receipt.windowsApplyingProcess === windowsProcessIdentity()) {
                return;
            }
            const isTarget = funnel_sameVersion(actual, receipt.target);
            const previousTarget = last?.id === receipt.id ? last.windowsTargetReady : undefined;
            const observation = Object.freeze({
                timestamp_ms: now,
                upgrade_funnel_id: receipt.id,
                source_version: receipt.source.version,
                source_build: receipt.source.build,
                target_version: receipt.target.version,
                target_build: receipt.target.build,
                actual_version: actual.version,
                actual_build: actual.build,
                actual_build_role: isTarget ? 'target' : 'source',
                ...!isTarget && previousTarget && previousTarget.timestamp_ms <= now && previousTarget.actual_version === receipt.target.version && previousTarget.actual_build === receipt.target.build ? {
                    prior_target_ready: previousTarget
                } : {},
                ...receipt.windowsInstallRootHash ? {
                    source_install_root_hash: receipt.windowsInstallRootHash
                } : {},
                correlation_source: explicit ? 'launcher' : 'applying_receipt',
                runtime_pid: process.pid,
                parent_pid: process.ppid,
                ...windowsRuntimeIdentity(process.execPath)
            });
            await this.logs.pushAnonymous({
                id: 'desktop_windows_upgrade_runtime_observed',
                target: (/* inlined export .PushTarget.File */"file"),
                level: base_LogLevel.Info,
                issue: false,
                payload: observation
            });
            await this.logs.flushLocalDiagnostics();
            this.persistedWindowsObservation = observation;
            if (!isTarget) {
                this.store.windowsReturned.remember(observation);
            } else if (explicit || readWindowsUpdateState(receipt, this.publicExecutable) === 'committed') {
                // A same-build copy found by receipt matching alone cannot prove this target launched.
                this.store.rememberWindowsApply({
                    ...receipt,
                    windowsTargetReady: {
                        upgrade_funnel_id: receipt.id,
                        timestamp_ms: now,
                        actual_version: actual.version,
                        actual_build: actual.build,
                        runtime_pid: observation.runtime_pid,
                        install_root_hash: observation.install_root_hash,
                        ...observation.runtime_version_directory_id ? {
                            runtime_version_directory_id: observation.runtime_version_directory_id
                        } : {}
                    }
                });
            }
        } catch  {
        // Local diagnostics must not affect readiness or the existing update outcome.
        }
    }
    snapshotMacShipIt(appliedAt) {
        try {
            const pathHash = installationPathHash(this.publicExecutable);
            const cursors = snapshotMacShipItLogs(this.publicExecutable, external_electron_.app.getPath('home'));
            return pathHash && cursors ? {
                appliedAt,
                cursors,
                installationPathHash: pathHash
            } : undefined;
        } catch  {
            return undefined;
        }
    }
    async observeMacShipIt(receipts, actual, observedAt) {
        try {
            // The native log is shared by this bundle ID. Inspect only the newest apply.
            const receipt = receipts.filter((candidate)=>candidate.applying).sort((a, b)=>(b.macShipIt?.appliedAt ?? b.startedAt) - (a.macShipIt?.appliedAt ?? a.startedAt))[0];
            const snapshot = receipt?.macShipIt;
            if (!receipt || !snapshot || receipt.outcome || snapshot.appliedAt > observedAt || observedAt - receipt.startedAt > OBSERVATION_MS || !funnel_sameVersion(actual, receipt.source) && !funnel_sameVersion(actual, receipt.target)) {
                return;
            }
            const observation = await readMacShipItOutcome(this.publicExecutable, external_electron_.app.getPath('home'), snapshot.cursors, snapshot.appliedAt, observedAt);
            const current = this.store.read(receipt.id);
            const currentSnapshot = current?.macShipIt;
            const lastObservedAt = currentSnapshot?.lastObservedAt ?? 0;
            if (!observation || !current || current.outcome || !currentSnapshot || observation.occurredAt < lastObservedAt) {
                return;
            }
            const { kind, occurredAt, errorDomain, errorCode, terminal } = observation;
            const pathHash = installationPathHash(this.publicExecutable);
            const pathMatches = pathHash === snapshot.installationPathHash;
            if (occurredAt > lastObservedAt) {
                try {
                    await this.logs.push({
                        id: 'desktop_macos_shipit_update_observed',
                        level: base_LogLevel.Info,
                        target: (/* inlined export .PushTarget.File */"file"),
                        payload: {
                            attempt_id: receipt.id,
                            operation_kind: 'upgrade',
                            result: kind,
                            source_version: receipt.source.version,
                            source_build: receipt.source.build,
                            target_version: receipt.target.version,
                            target_build: receipt.target.build,
                            actual_version: actual.version,
                            actual_build: actual.build,
                            native_occurred_at: occurredAt,
                            ...terminal ? {
                                retries_exhausted: true
                            } : {},
                            ...pathHash === undefined ? {} : {
                                install_path_matches: pathMatches
                            },
                            ...errorDomain === undefined ? {} : {
                                native_error_domain: errorDomain
                            },
                            ...errorCode === undefined ? {} : {
                                native_error_code: errorCode
                            }
                        }
                    });
                    const latest = this.store.read(receipt.id);
                    if (latest?.macShipIt) {
                        this.store.write({
                            ...latest,
                            macShipIt: {
                                ...latest.macShipIt,
                                lastObservedAt: occurredAt
                            }
                        });
                    }
                } catch  {
                // Local diagnostics delivery is independent of reporting the upgrade outcome.
                }
            }
            if (kind === 'install_failed' && terminal && pathMatches && funnel_sameVersion(actual, receipt.source) && this.store.read(receipt.id)?.macShipIt) {
                this.finish(receipt.id, 'failure', 'applying', 'native_update_failed', actual.build, occurredAt);
            }
        } catch  {
        // ShipIt log collection must not interfere with readiness.
        }
    }
    async reportWindowsReady(receipts, actualBuild, readyAt) {
        try {
            let match = this.findWindowsCommit(receipts);
            if (!match && windowsRuntimeIdentity(process.execPath).runtime_image_role === 'versioned') {
                // The current slot's journal can briefly be unreadable during publication.
                for(let probe = 1; probe < WINDOWS_COMMIT_INITIAL_PROBES && !match; probe += 1){
                    await (0,external_node_timers_promises_namespaceObject.setTimeout)(WINDOWS_COMMIT_POLL_MS, undefined, {
                        ref: false
                    });
                    match = this.findWindowsCommit(receipts);
                }
            }
            if (match) {
                // This target became ready within the observation window even if commit crosses it.
                this.windowsCommitReceiptId = match.id;
                if (match.committed || await this.waitForWindowsCommit(match.id)) {
                    this.finish(match.id, 'success', 'app_ready', undefined, actualBuild, readyAt);
                    return;
                }
            }
        } catch  {
        // Confirmation runs independently of the ready callback.
        } finally{
            this.windowsCommitReceiptId = undefined;
        }
        this.recover();
    }
    findWindowsCommit(receipts) {
        for (const receipt of receipts){
            const state = readWindowsUpdateState(receipt, this.publicExecutable);
            if (state === 'committed' || state === 'waiting-for-commit') {
                return {
                    id: receipt.id,
                    committed: state === 'committed'
                };
            }
        }
    }
    async waitForWindowsCommit(id) {
        const deadline = performance.now() + WINDOWS_COMMIT_OBSERVATION_MS;
        let remaining = deadline - performance.now();
        while(remaining > 0){
            await (0,external_node_timers_promises_namespaceObject.setTimeout)(Math.min(WINDOWS_COMMIT_POLL_MS, remaining), undefined, {
                ref: false
            });
            const receipt = this.store.read(id);
            if (!receipt || receipt.outcome) {
                return false;
            }
            const state = readWindowsUpdateState(receipt, this.publicExecutable);
            if (state === 'committed') {
                return true;
            }
            if (state === 'failure') {
                return false;
            }
            remaining = deadline - performance.now();
        }
        return false;
    }
    prune(now) {
        const receipts = this.store.list();
        for (const receipt of receipts){
            const age = now - receipt.startedAt;
            if (age > funnel_RETENTION_MS) {
                this.store.remove(receipt.id);
            } else if (!receipt.outcome && age > OBSERVATION_MS && receipt.id !== this.windowsCommitReceiptId) {
                this.finish(receipt.id, 'failure', 'app_ready', 'observation_timeout');
            }
        }
        return receipts.filter((receipt)=>now - receipt.startedAt <= funnel_RETENTION_MS);
    }
    async flush() {
        this.flushRequested = true;
        if (this.flushing) {
            return;
        }
        this.flushing = true;
        try {
            while(this.flushRequested){
                this.flushRequested = false;
                for (const receipt of this.store.list()){
                    await this.deliver(receipt);
                }
            }
        } catch  {
        // Retry from the durable receipt after another update or app launch.
        } finally{
            this.flushing = false;
        }
    }
    async deliver(receipt) {
        const context = {
            attempt_id: receipt.id,
            operation_kind: 'upgrade',
            started_at: receipt.startedAt,
            source_build: receipt.source.build,
            target_build: receipt.target.build,
            trigger: receipt.trigger
        };
        try {
            if (!receipt.startDelivered) {
                await this.logs.reportDesktopFunnel({
                    ...context,
                    result: 'started',
                    phase: 'download'
                });
                const current = this.store.read(receipt.id);
                if (!current || !this.store.write({
                    ...current,
                    startDelivered: true
                })) {
                    return;
                }
            }
            const completed = this.store.read(receipt.id);
            const outcome = completed?.outcome;
            if (completed && outcome) {
                await this.logs.reportDesktopFunnel({
                    ...context,
                    result: outcome.result,
                    phase: outcome.phase,
                    reason_code: outcome.reason,
                    actual_build: outcome.actualBuild,
                    finished_at: outcome.finishedAt
                });
                if (process.platform === 'win32' && completed.applying) {
                    this.store.rememberWindowsApply(completed);
                }
                this.store.remove(receipt.id);
            }
        } catch  {
        // Keep failed deliveries available for the next flush.
        }
    }
    constructor(){
        this.windowsLaunchId = process.platform === 'win32' ? consumeWindowsUpgradeLaunchId() : undefined;
        this.flushing = false;
        this.flushRequested = false;
    }
}
__decorate([
    inject(UPDATE_LOGS),
    __metadata("design:type", Function)
], funnel_UpdateFunnel.prototype, "getLogs", void 0);
__decorate([
    inject(CLIENT_NODE_LOGS_CONFIG),
    __metadata("design:type", typeof ClientNodeLogsConfig === "undefined" ? Object : ClientNodeLogsConfig)
], funnel_UpdateFunnel.prototype, "logsConfig", void 0);
__decorate([
    inject(CLIENT_NODE_PUBLIC_EXECUTABLE_PATH),
    __metadata("design:type", String)
], funnel_UpdateFunnel.prototype, "publicExecutable", void 0);
funnel_UpdateFunnel = __decorate([
    injectable()
], funnel_UpdateFunnel);

;

export { OBSERVATION_MS, funnel_RETENTION_MS, MAX_RECEIPTS, WINDOWS_COMMIT_OBSERVATION_MS, WINDOWS_COMMIT_POLL_MS, WINDOWS_COMMIT_INITIAL_PROBES, funnel_sameVersion, funnel_UpdateFunnel };
