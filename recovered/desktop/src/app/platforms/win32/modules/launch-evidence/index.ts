import { LAUNCH_EVIDENCE_UUID } from './consts';
import { sanitizeClientNodeWindowsLaunchEvidence } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/windows-launch-evidence/utils';
import { utils_installationLocation } from './utils';
import { isTerminalOutcome } from './utils';
import { transportProjection } from './utils';
import { utils_ownValue } from './utils';
import { reportClientNodeWindowsLaunchEvidence } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/windows-launch-evidence/index';
import { DesktopConfiguration } from '../../../../modules/configuration/index';
import { WindowsLaunchEvidenceProcess } from './modules/native-process/index';
import { WindowsLaunchEvidenceStore } from './modules/store/index';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_timers_promises_namespaceObject from 'node:timers/promises';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class WindowsLaunchEvidence {
    prepare(attemptId) {
        try {
            if (!LAUNCH_EVIDENCE_UUID.test(attemptId) || this.attemptId === attemptId) {
                return;
            }
            const config = this.configuration.logsConfig;
            if (config.platform !== 'windows') {
                return;
            }
            // Observe quit intent before begin's event-settling delay. Startup failure
            // cleanup also calls stop(), so it must not cancel optional collection.
            if (!this.observingQuit) {
                this.configuration.application.once('before-quit', ()=>{
                    this.quitting = true;
                    this.deliveryReady = false;
                });
                this.observingQuit = true;
            }
            this.config = config;
            this.attemptId = attemptId;
            this.active = undefined;
            this.finalAccepted = false;
            this.finalFrozen = false;
            this.deliveryReady = false;
            this.replayStarted = false;
            this.prepared = this.store.prepare(config);
            this.track(this.prepared);
        } catch  {
        // Missing diagnostics storage/configuration cannot block startup.
        }
    }
    begin(options) {
        try {
            if (!this.config || !this.attemptId || this.active) {
                return;
            }
            const input = sanitizeClientNodeWindowsLaunchEvidence({
                reportId: (0,external_node_crypto_.randomUUID)(),
                launchAttemptId: this.attemptId,
                capturedAt: Date.now(),
                appVersion: this.config.appVersion,
                environment: this.config.defaultEnvironment,
                revision: 'initial',
                outcome: 'pending',
                collectionState: 'pending',
                installationLocation: utils_installationLocation(options.monitorPath)
            });
            if (!input) {
                return;
            }
            this.active = {
                version: 1,
                input
            };
            // Queue only the sanitized envelope. Disk IO must not delay the direct Host
            // spawn; a process crash before this asynchronous write completes can lose it.
            this.track(this.persist(this.active));
            this.track(this.collect(options, input.reportId, input.capturedAt));
        } catch  {
        // A diagnostic preparation failure never changes the fallback decision.
        }
    }
    markOutcome(outcome, hostError, transport) {
        try {
            // The existing upload outbox persists synchronously. Admit new evidence and
            // source replay only after Host/Adapter initialization has settled, including
            // normal launches that did not create an active monitor-failure report.
            if (!this.quitting && [
                'initialized',
                'spawn_failed',
                'initialization_failed'
            ].includes(outcome)) {
                this.deliveryReady = true;
                if (!this.replayStarted && this.prepared && this.attemptId) {
                    this.replayStarted = true;
                    this.track(this.replay(this.prepared, this.attemptId));
                }
            }
            if (!this.active || this.finalAccepted || this.finalFrozen) {
                return;
            }
            const previous = this.active.input;
            const nextOutcome = isTerminalOutcome(previous.outcome) ? previous.outcome : outcome;
            const projection = transportProjection(transport);
            const error = {
                code: utils_ownValue(hostError, 'code'),
                errno: utils_ownValue(hostError, 'errno'),
                syscall: utils_ownValue(hostError, 'syscall')
            };
            this.update({
                ...previous,
                ...projection,
                ...Object.values(error).some((value)=>value !== undefined) ? {
                    hostError: error
                } : {},
                outcome: nextOutcome
            });
        } catch  {
        // Evidence enrichment cannot replace the original initialization outcome.
        }
    }
    refreshTransportSnapshot(snapshot) {
        try {
            if (this.active && !this.finalAccepted && !this.finalFrozen) {
                this.update({
                    ...this.active.input,
                    ...transportProjection(snapshot)
                });
            }
        } catch  {
        // Ignore malformed optional snapshots.
        }
    }
    getSnapshot() {
        return sanitizeClientNodeWindowsLaunchEvidence(this.active?.input);
    }
    hasPending() {
        return this.pending.size > 0 || this.active !== undefined && !this.finalAccepted;
    }
    async waitForPending() {
        let expired = false;
        let timer;
        const deadline = new Promise((resolve)=>{
            timer = setTimeout(()=>{
                expired = true;
                resolve();
            }, 6500);
            timer.unref();
        });
        try {
            // Collection can enqueue delivery after this drain starts. Keep one total
            // deadline while observing newly admitted work, never await native termination.
            while(!expired && this.pending.size > 0){
                await Promise.race([
                    Promise.all([
                        ...this.pending
                    ]),
                    deadline
                ]);
            }
        } catch  {
        // Bootstrap recovery must remain available when evidence delivery fails.
        } finally{
            clearTimeout(timer);
        }
    }
    stop() {
        this.markOutcome('interrupted');
    }
    update(candidate) {
        if (!this.active || this.finalAccepted || this.finalFrozen) {
            return;
        }
        const input = sanitizeClientNodeWindowsLaunchEvidence(candidate);
        if (!input) {
            return;
        }
        const complete = input.collectionState !== 'pending' && isTerminalOutcome(input.outcome);
        const next = {
            ...input,
            revision: complete ? 'final' : 'initial'
        };
        const initialAccepted = this.active.initialAccepted && !complete;
        this.active = {
            version: 1,
            input: next,
            ...initialAccepted ? {
                initialAccepted: true
            } : {}
        };
        this.track(this.persist(this.active));
        if (complete && this.deliveryReady && !this.quitting) {
            this.track(this.deliver(this.active));
        }
    }
    async collect(options, reportId, failedAtMs) {
        try {
            await (0,external_node_timers_promises_namespaceObject.setTimeout)((/* inlined export .LAUNCH_EVIDENCE_EVENT_SETTLING_MS */1000), undefined, {
                ref: false
            });
            const result = this.quitting ? {
                state: 'unavailable',
                failure: {
                    reason: 'interrupted'
                }
            } : options.bindingPath ? await this.nativeProcess.collect({
                bindingPath: options.bindingPath,
                monitorPath: options.monitorPath,
                hostPath: options.hostPath,
                failedAtMs
            }) : {
                state: 'unavailable',
                failure: {
                    reason: 'binding_unavailable'
                }
            };
            if (this.active?.input.reportId !== reportId) {
                return;
            }
            this.update({
                ...this.active.input,
                collectionState: result.state,
                ...result.failure ? {
                    collectionFailure: result.failure
                } : {},
                ...result.state === 'completed' ? {
                    evidence: result.evidence
                } : {}
            });
        } catch  {
            if (this.active?.input.reportId === reportId) {
                this.update({
                    ...this.active.input,
                    collectionState: 'unavailable'
                });
            }
        }
    }
    async replay(prepared, attemptId) {
        try {
            await prepared;
            if (this.quitting || this.attemptId !== attemptId) {
                return;
            }
            for (const record of (await this.store.readAll())){
                if (this.quitting || this.attemptId !== attemptId) {
                    return;
                }
                if (record.input.launchAttemptId === attemptId) {
                    continue;
                }
                let replay = record;
                if (!isTerminalOutcome(record.input.outcome) || record.input.collectionState === 'pending') {
                    replay = {
                        version: 1,
                        input: {
                            ...record.input,
                            revision: 'replayed',
                            outcome: isTerminalOutcome(record.input.outcome) ? record.input.outcome : 'interrupted',
                            collectionState: record.input.collectionState === 'pending' ? 'unavailable' : record.input.collectionState
                        }
                    };
                    await this.persist(replay);
                }
                if (this.quitting || this.attemptId !== attemptId) {
                    return;
                }
                await this.deliver(replay);
            }
        } catch  {
        // Keep the source; a later launch can replay it without changing app startup.
        }
    }
    async deliver(record) {
        const config = this.config;
        const key = `${record.input.reportId}:${record.input.revision}`;
        if (!config || !this.deliveryReady || this.quitting || this.uploading.has(key)) {
            return;
        }
        this.uploading.add(key);
        if (record.input.revision === 'final' && this.active?.input.reportId === record.input.reportId) {
            // A queue ID must always identify the same payload. Once delivery starts,
            // late transport observations cannot silently mutate this final revision.
            this.finalFrozen = true;
        }
        try {
            const result = await reportClientNodeWindowsLaunchEvidence(config, record.input);
            if (result.upload_status !== 'completed' && result.upload_status !== 'queued' || typeof result.diagnostic_upload_id !== 'string' || !LAUNCH_EVIDENCE_UUID.test(result.diagnostic_upload_id)) {
                return;
            }
            const current = await this.store.read(record.input.reportId);
            const active = this.active?.input.reportId === record.input.reportId;
            if (record.input.revision === 'initial') {
                // A queued partial observation must not discard the source for the later final outcome.
                if (active) {
                    if (this.active?.input.revision === 'initial') {
                        this.active = {
                            ...this.active,
                            initialAccepted: true
                        };
                        await this.persist(this.active);
                    }
                } else if (current?.input.revision === 'initial') {
                    await this.persist({
                        ...current,
                        initialAccepted: true
                    });
                }
            } else if (!current || JSON.stringify(current.input) === JSON.stringify(record.input)) {
                await this.store.remove(record.input.reportId);
                if (active && this.active?.input.revision === record.input.revision) {
                    this.finalAccepted = true;
                }
            }
        } catch  {
        // Neither a failed Sentry send nor a failed queue write discards the local source.
        } finally{
            this.uploading.delete(key);
        }
    }
    async persist(record) {
        try {
            await this.store.write(record);
        } catch  {
        // Continue collection and try the independently durable adapter queue.
        }
    }
    async track(task) {
        this.pending.add(task);
        try {
            await task;
        } catch  {
        // All background activity is optional.
        } finally{
            this.pending.delete(task);
        }
    }
    constructor(){
        this.finalAccepted = false;
        this.finalFrozen = false;
        this.observingQuit = false;
        this.quitting = false;
        this.deliveryReady = false;
        this.replayStarted = false;
        this.pending = new Set();
        this.uploading = new Set();
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], WindowsLaunchEvidence.prototype, "configuration", void 0);
__decorate([
    inject(WindowsLaunchEvidenceProcess),
    __metadata("design:type", typeof WindowsLaunchEvidenceProcess === "undefined" ? Object : WindowsLaunchEvidenceProcess)
], WindowsLaunchEvidence.prototype, "nativeProcess", void 0);
__decorate([
    inject(WindowsLaunchEvidenceStore),
    __metadata("design:type", typeof WindowsLaunchEvidenceStore === "undefined" ? Object : WindowsLaunchEvidenceStore)
], WindowsLaunchEvidence.prototype, "store", void 0);
WindowsLaunchEvidence = __decorate([
    injectable()
], WindowsLaunchEvidence);

;

export { WindowsLaunchEvidence };
