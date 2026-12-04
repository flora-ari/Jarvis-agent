import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { safeSocketServerReference } from './diagnostics';
import { SOCKET_WATCHDOG_RUN_ID } from './consts';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { SOCKET_FAILURE_LOCATION } from './diagnostics';
import { SOCKET_STARTUP_CAUSE_CODES } from './diagnostics';
import { SOCKET_STARTUP_CAUSE_NAMES } from './diagnostics';
import { SocketDiagnosticTimeline } from './diagnostics';
import { RuntimeDiagnosticRecorder } from '../../../logs/modules/runtime-diagnostics/modules/recorder/index';
import { SocketWatchdogNetwork } from './network';
import * as external_node_perf_hooks_ from 'node:perf_hooks';
import * as external_electron_ from 'electron';
import * as external_node_os_namespaceObject from 'node:os';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













const SAFE_DIAGNOSTICS = new Set([
    'classic.start',
    'socket.opening',
    'socket.open',
    'socket.connected',
    'socket.close',
    'socket.close_failed',
    'socket.close_watchdog_timeout',
    'socket.error',
    'socket.setup_failed',
    'socket.unauthorized',
    'socket.auth_retry',
    'socket.unavailable',
    'socket.reconnect_scheduled',
    'socket.connection_attempt',
    'socket.connect_skipped',
    'socket.setup_phase',
    'socket.reconnect_fired',
    'socket.reconnect_cancelled',
    'socket.resume_requested',
    'socket.handshake_timeout',
    'socket.handshake_protocol_invalid',
    'socket.heartbeat_ack_timeout',
    'socket.replacement_yielded',
    'socket.replacement_takeover_scheduled',
    'auth.token_missing',
    'cloud.hello_ack',
    'cloud.resume_ok',
    'cloud.resume_failed',
    'device.hello',
    'device.resume'
]);
const safeInteger = (value)=>typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
const SAFE_ERROR_CODES = new Set(Object.values(base_InterfaceErrorCode));
const SAFE_TRANSPORT_ERROR_CODES = new Set([
    ...SAFE_ERROR_CODES,
    'ECONNRESET',
    'ECONNREFUSED',
    'EPIPE',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ETIMEDOUT',
    'ENETUNREACH',
    'EHOSTUNREACH',
    'UND_ERR_CONNECT_TIMEOUT',
    'UND_ERR_HEADERS_TIMEOUT',
    'UND_ERR_BODY_TIMEOUT',
    'UND_ERR_SOCKET',
    'CERT_HAS_EXPIRED',
    'DEPTH_ZERO_SELF_SIGNED_CERT',
    'ERR_TLS_CERT_ALTNAME_INVALID',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE'
]);
const watchdog_PHASES = new Set([
    'token',
    'register',
    'ticket',
    'opening',
    'hello',
    'resume',
    'accepted'
]);
const RESULTS = new Set([
    'started',
    'succeeded',
    'failed',
    'cancelled'
]);
const ERROR_KINDS = new Set([
    'network',
    'timeout',
    'http',
    'protocol',
    'transport',
    'other'
]);
const SKIP_REASONS = new Set([
    'aborted',
    'connecting',
    'socket_present'
]);
const CANCEL_REASONS = new Set([
    'client_closed',
    'manual_nudge',
    'network_online'
]);
const STARTUP_FIELDS = new Set([
    'startup_application_build',
    'startup_initialized',
    'startup_initialization_pending',
    'startup_start_task_pending',
    'startup_phase',
    'startup_phase_code',
    'startup_result',
    'startup_phase_since',
    'startup_phase_age_ms',
    'startup_in_flight',
    'startup_attempt',
    'startup_generation',
    'startup_last_failure_phase',
    'startup_last_failure_phase_code',
    'startup_last_failure_cause_code',
    'startup_last_failure_cause_name',
    'startup_last_failure_cause_location',
    'startup_last_failure_code',
    'startup_last_failure_http_status',
    'startup_last_failure_terminal',
    'startup_last_failure_at',
    'startup_client_start_called_at',
    'startup_retry_pending',
    'startup_retry_scheduled_at',
    'startup_retry_due_at',
    'startup_retry_delay_ms',
    'startup_retry_fired_at',
    'startup_retry_fired_due_at',
    'startup_retry_lateness_ms',
    'startup_retry_cancelled_at',
    'startup_retry_cancel_reason',
    'startup_retry_skipped_at',
    'startup_retry_skip_reason'
]);
const STARTUP_PHASES = new Set([
    'auth_context',
    'device_profile',
    'client_create',
    'client_start'
]);
const STARTUP_RESULTS = new Set([
    'starting',
    'failed',
    'retry_scheduled',
    'retry_fired',
    'retry_cancelled',
    'retry_skipped',
    'client_start_called'
]);
const STARTUP_REASONS = new Set([
    'already_scheduled',
    'owner_disposed',
    'not_demanded',
    'client_present',
    'barrier_suspended',
    'generation_changed',
    'scope_changed',
    'signed_out',
    'new_demand',
    'client_created',
    'session_stopped',
    'traffic_lane_changed',
    'unauthorized'
]);
class SocketWatchdog {
    start(readSnapshot) {
        if (this.timer) {
            return;
        }
        this.readSnapshot = readSnapshot;
        this.lastTick = external_node_perf_hooks_.performance.now();
        this.lastWallTick = Date.now();
        this.graceUntil = this.lastTick + (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000);
        this.refresh();
        try {
            external_electron_.powerMonitor?.on?.('suspend', this.onSuspend);
            external_electron_.powerMonitor?.on?.('resume', this.onResume);
        } catch  {
        // Runtime availability differs during startup/shutdown; timer-gap detection still applies.
        }
        this.timer = setInterval(()=>this.tick(), (/* inlined export .SOCKET_WATCHDOG_INTERVAL_MS */60000));
        this.timer.unref();
    }
    dispose() {
        if (!this.timer && !this.readSnapshot) {
            return;
        }
        try {
            const snapshot = this.readSnapshot?.();
            if (snapshot) {
                // A final snapshot may already belong to a new account. Clear the old
                // scope without interpreting an unobserved Connected state as recovery.
                if ((snapshot.signedIn && snapshot.demanded ? snapshot.scope : null) !== this.scope) {
                    this.synchronize(snapshot);
                }
                this.record('desktop_socket_watchdog_stopped', snapshot, {
                    reason: 'owner_disposed'
                });
            }
        } catch  {
        // A final local checkpoint is best effort and cannot prevent clean owner teardown.
        }
        clearInterval(this.timer);
        this.timer = undefined;
        this.readSnapshot = undefined;
        this.cancelRecovery('owner_disposed');
        this.scopeGeneration += 1;
        this.episode = null;
        this.cancelProbe();
        try {
            external_electron_.powerMonitor?.removeListener?.('suspend', this.onSuspend);
            external_electron_.powerMonitor?.removeListener?.('resume', this.onResume);
        } catch  {
        // Diagnostics cannot make Socket teardown fail.
        }
    }
    /** Called synchronously by the owner so recovery/account changes invalidate pending probes. */ refresh() {
        if (!this.readSnapshot) {
            return;
        }
        try {
            this.synchronize(this.readSnapshot());
        } catch  {
        // Account configuration may still be initializing; the next checkpoint retries it.
        }
    }
    reset() {
        this.cancelProbe();
        this.cancelRecovery('owner_reset');
        this.scopeGeneration += 1;
        this.scope = null;
        this.disconnectedSince = null;
        this.graceUntil = external_node_perf_hooks_.performance.now() + (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000);
        this.episode = null;
        this.telemetry = {};
        this.retryAttempt = 0;
        this.registeredDeviceId = null;
        this.currentAttempt = null;
        this.phaseStarted = null;
        this.replacementYield = null;
        this.lastCloseAttempt = null;
        this.lastCloseClientGeneration = 0;
        this.diagnosticTimeline.reset();
    }
    observe(event) {
        const now = Date.now();
        if (event.type === 'cloud.heartbeat_ack') {
            this.telemetry.last_heartbeat_ack_at = now;
            return;
        }
        if (!SAFE_DIAGNOSTICS.has(event.type)) {
            return;
        }
        const payload = typeof event.payload === 'object' && event.payload !== null ? event.payload : {};
        const code = safeInteger(payload.code);
        const suppliedAttempt = safeInteger(payload.attemptId);
        const attempt = suppliedAttempt !== null && suppliedAttempt > 0 ? suppliedAttempt : null;
        if (event.type === 'classic.start') {
            this.clearReplacementYield();
            this.clientGeneration += 1;
            this.currentAttempt = null;
            this.clearPhase();
            this.telemetry.current_attempt_id = null;
            this.telemetry.transport_client_generation = this.clientGeneration;
            this.telemetry.attempt_started_at = null;
            this.telemetry.attempt_result = null;
            this.telemetry.attempt_pending = false;
            this.telemetry.next_retry_at = null;
        } else if (attempt !== null) {
            // Owner generation guards reject old clients. Within a client, late work
            // from a previous attempt must not settle the current attempt's phase.
            if (this.currentAttempt !== null && attempt < this.currentAttempt) {
                return;
            }
            if (attempt !== this.currentAttempt) {
                this.clearReplacementYield();
                this.currentAttempt = attempt;
                this.telemetry.current_attempt_id = attempt;
                this.clearPhase();
            }
        }
        this.telemetry.last_diagnostic_at = now;
        this.telemetry.last_diagnostic_type = event.type;
        this.telemetry.last_diagnostic_code = code;
        this.diagnosticTimeline.observe(event.type, attempt, payload.phase, code);
        if (event.type === 'classic.start' || event.type === 'socket.connection_attempt' && payload.result === 'started') {
            this.telemetry.reconnect_intent = 'connecting';
            this.telemetry.replacement_policy = null;
        }
        if (event.type === 'socket.replacement_yielded') {
            this.telemetry.reconnect_intent = 'yielded_to_replacement';
            this.telemetry.replacement_policy = payload.policy === 'yield' || payload.policy === 'bounded-takeover' ? payload.policy : null;
            this.telemetry.replacement_takeover_attempts = safeInteger(payload.attempts);
            this.telemetry.next_retry_at = null;
            if (attempt !== null && this.telemetry.replacement_policy !== null && this.telemetry.last_close_code === 4002 && this.lastCloseAttempt === attempt && this.lastCloseClientGeneration === this.clientGeneration && this.telemetry.last_close_initiator === 'peer_or_network' && !this.replacementYield) {
                this.replacementYield = {
                    at: now,
                    previousEpisodeId: this.episode?.id ?? null,
                    previousEpisodeDurationMs: this.disconnectedSince === null ? null : Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.disconnectedSince)),
                    previousEpisodeReported: this.episode?.reported ?? false,
                    reported: false
                };
                // Yield is a deliberate terminal state, not successful recovery or a
                // retry that stalled. Fence any health result already in flight.
                this.cancelProbe();
                this.cancelRecovery('replacement_yielded');
                this.disconnectedSince = null;
                this.episode = null;
            }
        }
        if (event.type === 'socket.replacement_takeover_scheduled') {
            this.telemetry.reconnect_intent = 'replacement_takeover';
            this.telemetry.replacement_policy = 'bounded-takeover';
            this.telemetry.replacement_takeover_attempts = safeInteger(payload.attempt);
        }
        if (event.type === 'socket.opening' || event.type === 'socket.open' || event.type === 'socket.error' || event.type === 'socket.close' || event.type === 'socket.close_watchdog_timeout') {
            this.captureTransport(payload, now, event.type === 'socket.error' || code === 1006);
        }
        if (event.type !== 'socket.setup_phase' && typeof payload.phase === 'string' && watchdog_PHASES.has(payload.phase)) {
            this.telemetry.last_setup_phase = payload.phase;
        }
        if (event.type === 'socket.connection_attempt' && attempt !== null) {
            if (payload.result === 'started') {
                this.telemetry.attempt_started_at = now;
                this.telemetry.attempt_pending = true;
                this.telemetry.attempt_result = 'started';
            } else if (payload.result === 'completed' || payload.result === 'cancelled') {
                this.telemetry.attempt_pending = false;
                this.telemetry.attempt_result = payload.result;
                if (payload.result === 'cancelled') {
                    this.telemetry.phase_pending = false;
                }
            }
        }
        if (event.type === 'socket.setup_phase' && attempt !== null && typeof payload.phase === 'string' && watchdog_PHASES.has(payload.phase) && typeof payload.result === 'string' && RESULTS.has(payload.result)) {
            if (payload.result === 'started') {
                const timeout = safeInteger(payload.timeoutMs);
                this.phaseStarted = external_node_perf_hooks_.performance.now();
                this.telemetry.current_phase = payload.phase;
                this.telemetry.last_setup_phase = payload.phase;
                this.telemetry.phase_started_at = now;
                this.telemetry.phase_pending = true;
                this.telemetry.phase_deadline_at = timeout === null ? null : safeInteger(now + timeout);
                this.telemetry.phase_result = 'started';
                this.telemetry.phase_duration_ms = null;
            } else if (this.telemetry.current_phase === payload.phase) {
                this.telemetry.phase_pending = false;
                this.telemetry.phase_result = payload.result;
                this.telemetry.phase_duration_ms = safeInteger(payload.durationMs);
            }
            if (payload.result === 'failed' && this.telemetry.current_phase === payload.phase) {
                this.captureFailure(payload, now);
            }
        }
        if (event.type === 'socket.setup_failed') {
            this.captureFailure(payload, now);
        }
        if (event.type === 'socket.connect_skipped') {
            this.telemetry.retry_guard_skip_at = now;
            this.telemetry.retry_guard_skip_attempt_id = attempt;
            this.telemetry.retry_guard_skip_client_generation = this.clientGeneration;
            this.telemetry.retry_guard_skip_reason = typeof payload.reason === 'string' && SKIP_REASONS.has(payload.reason) ? payload.reason : null;
        }
        if (event.type === 'socket.connected') {
            this.clearReplacementYield();
            this.telemetry.last_connected_at = now;
            this.telemetry.reconnect_intent = 'connected';
        }
        if (event.type === 'cloud.hello_ack' || event.type === 'cloud.resume_ok') {
            this.telemetry.last_handshake_at = now;
        }
        if (event.type === 'socket.close' || event.type === 'socket.close_watchdog_timeout') {
            if (code !== 4002) {
                this.clearReplacementYield();
            }
            this.telemetry.last_close_at = now;
            this.lastCloseAttempt = attempt;
            this.lastCloseClientGeneration = this.clientGeneration;
            this.telemetry.last_close_code = code;
            this.telemetry.last_close_clean = typeof payload.wasClean === 'boolean' ? payload.wasClean : null;
            this.telemetry.last_close_initiator = payload.closeInitiator === 'client' || payload.closeInitiator === 'peer_or_network' ? payload.closeInitiator : null;
            this.telemetry.last_client_close_code = safeInteger(payload.requestedCloseCode);
        }
        if (event.type === 'socket.reconnect_scheduled') {
            this.clearReplacementYield();
            const delay = safeInteger(payload.delayMs);
            this.retryAttempt += 1;
            if (this.episode) {
                this.episode.retryCount += 1;
            }
            this.telemetry.retry_attempt = this.retryAttempt;
            this.telemetry.retry_delay_ms = delay;
            this.telemetry.next_retry_at = delay === null ? null : safeInteger(now + delay);
            this.telemetry.retry_scheduled_at = now;
            this.telemetry.retry_scheduled_attempt_id = attempt;
            this.telemetry.retry_scheduled_client_generation = this.clientGeneration;
            this.telemetry.reconnect_intent = 'retry_scheduled';
        }
        if (event.type === 'socket.reconnect_fired') {
            this.telemetry.retry_scheduled_at = safeInteger(payload.scheduledAt);
            this.telemetry.retry_due_at = safeInteger(payload.dueAt);
            this.telemetry.retry_fired_at = safeInteger(payload.firedAt);
            this.telemetry.retry_delay_ms = safeInteger(payload.delayMs);
            this.telemetry.retry_lateness_ms = safeInteger(payload.latenessMs);
            this.telemetry.retry_fired_attempt_id = attempt;
            this.telemetry.retry_fired_client_generation = this.clientGeneration;
            this.telemetry.next_retry_at = null;
            this.telemetry.retry_fired_count = (safeInteger(this.telemetry.retry_fired_count) ?? 0) + 1;
        }
        if (event.type === 'socket.reconnect_cancelled') {
            this.telemetry.retry_cancelled_at = now;
            this.telemetry.retry_cancel_reason = typeof payload.reason === 'string' && CANCEL_REASONS.has(payload.reason) ? payload.reason : null;
            this.telemetry.next_retry_at = null;
        }
        if (event.type === 'socket.opening') {
            this.telemetry.next_retry_at = null;
        }
    }
    clearPhase() {
        this.phaseStarted = null;
        this.telemetry.current_phase = null;
        this.telemetry.phase_started_at = null;
        this.telemetry.phase_pending = false;
        this.telemetry.phase_deadline_at = null;
        this.telemetry.phase_result = null;
        this.telemetry.phase_duration_ms = null;
        this.telemetry.last_setup_phase = null;
    }
    clearReplacementYield() {
        this.replacementYield = null;
        if (this.telemetry.reconnect_intent === 'yielded_to_replacement') {
            this.telemetry.reconnect_intent = 'unknown';
        }
    }
    isYielded(snapshot) {
        return this.replacementYield !== null && snapshot.clientPresent && snapshot.activeContext && !snapshot.accountSuspended && snapshot.status === (/* inlined export .SocketStatus.Reconnecting */"reconnecting") && this.telemetry.reconnect_intent === 'yielded_to_replacement';
    }
    reportReplacementYield(snapshot, now) {
        const yielded = this.replacementYield;
        if (!yielded || yielded.reported || this.lastRemoteReport !== null && now - this.lastRemoteReport < (/* inlined export .SOCKET_WATCHDOG_REMOTE_INTERVAL_MS */60000)) {
            return;
        }
        yielded.reported = true;
        this.lastRemoteReport = now;
        this.recordPayload('desktop_socket_watchdog_yielded', this.createPayload(snapshot, {
            replacement_yielded_at: yielded.at,
            previous_outage_episode_id: yielded.previousEpisodeId,
            previous_outage_duration_ms: yielded.previousEpisodeDurationMs,
            previous_outage_issue_reported: yielded.previousEpisodeReported,
            replacement_owner_status: 'unverified',
            recovery_report_state: 'not_applicable',
            network_online: this.network.online()
        }), false, true);
    }
    captureFailure(payload, now) {
        this.telemetry.last_failure_at = now;
        this.telemetry.last_failure_phase = typeof payload.phase === 'string' && watchdog_PHASES.has(payload.phase) ? payload.phase : null;
        const status = safeInteger(payload.status);
        this.telemetry.last_failure_http_status = status !== null && status >= 100 && status <= 599 ? status : null;
        this.telemetry.last_failure_error_code = typeof payload.errorCode === 'string' && SAFE_TRANSPORT_ERROR_CODES.has(payload.errorCode) ? payload.errorCode : null;
        this.telemetry.last_failure_error_kind = typeof payload.errorKind === 'string' && ERROR_KINDS.has(payload.errorKind) ? payload.errorKind : null;
        this.telemetry.last_failure_attempt_id = this.currentAttempt;
        this.telemetry.last_failure_client_generation = this.clientGeneration;
        this.telemetry.last_failure_request_id = safeSocketServerReference(payload.requestId, 'request');
        this.telemetry.last_failure_ray_id = safeSocketServerReference(payload.rayId, 'ray');
    }
    captureTransport(payload, now, failed) {
        this.telemetry.transport_source = payload.transportSource === 'node-undici' ? 'node-undici' : 'unavailable';
        const state = safeInteger(payload.wsReadyState);
        if (state !== null && state <= 3) {
            this.telemetry.ws_ready_state_observed = state;
            this.telemetry.ws_ready_state_observed_at = now;
        }
        if (!failed) {
            return;
        }
        const status = safeInteger(payload.transportResponseStatus);
        const errno = payload.transportErrorErrno;
        this.telemetry.last_transport_error_at = now;
        this.telemetry.last_transport_error_attempt_id = this.currentAttempt;
        this.telemetry.last_transport_error_client_generation = this.clientGeneration;
        this.telemetry.last_transport_source = payload.transportSource === 'node-undici' ? 'node-undici' : 'unavailable';
        this.telemetry.last_transport_request_observed = payload.transportSource === 'node-undici' ? payload.transportRequestObserved === true : null;
        this.telemetry.last_transport_response_status = status !== null && status >= 100 && status <= 599 ? status : null;
        this.telemetry.last_transport_error_code = typeof payload.transportErrorCode === 'string' && SAFE_TRANSPORT_ERROR_CODES.has(payload.transportErrorCode) ? payload.transportErrorCode : null;
        this.telemetry.last_transport_error_errno = typeof errno === 'number' && Number.isInteger(errno) && errno >= -2147483648 && errno <= 2147483647 ? errno : null;
        this.telemetry.last_transport_error_syscall = typeof payload.transportErrorSyscall === 'string' && [
            'getaddrinfo',
            'connect',
            'read',
            'write'
        ].includes(payload.transportErrorSyscall) ? payload.transportErrorSyscall : null;
        this.telemetry.last_transport_request_id = safeSocketServerReference(payload.transportRequestId, 'request');
        this.telemetry.last_transport_ray_id = safeSocketServerReference(payload.transportRayId, 'ray');
        this.telemetry.last_transport_probe_stop_reason = typeof payload.transportProbeStopReason === 'string' && [
            'open',
            'error',
            'close',
            'timeout',
            'constructor_error'
        ].includes(payload.transportProbeStopReason) ? payload.transportProbeStopReason : null;
        this.telemetry.last_transport_elapsed_ms = safeInteger(payload.transportElapsedMs);
    }
    cancelProbe() {
        this.generation += 1;
        this.flight?.abort();
        this.flight = undefined;
        this.resetHealthConfirmation();
    }
    resetHealthConfirmation() {
        this.healthySince = null;
        this.lastHealthyConfirmation = null;
        this.firstHealthOkAt = null;
        this.lastHealthOkAt = null;
        this.consecutiveHealthConfirmations = 0;
    }
    confirmHealth(healthy) {
        if (!healthy) {
            this.resetHealthConfirmation();
            return;
        }
        const now = external_node_perf_hooks_.performance.now();
        this.expireHealthConfirmation(now);
        if (this.healthySince === null) {
            this.healthySince = now;
            this.firstHealthOkAt = Date.now();
        }
        this.lastHealthyConfirmation = now;
        this.lastHealthOkAt = Date.now();
        this.consecutiveHealthConfirmations += 1;
    }
    expireHealthConfirmation(now) {
        if (this.lastHealthyConfirmation !== null && now - this.lastHealthyConfirmation > (/* inlined export .SOCKET_WATCHDOG_HEALTH_CONFIRMATION_MAX_GAP_MS */70000)) {
            this.resetHealthConfirmation();
        }
    }
    synchronize(snapshot) {
        const now = external_node_perf_hooks_.performance.now();
        const scope = snapshot.signedIn && snapshot.demanded ? snapshot.scope : null;
        if (scope !== this.scope) {
            this.cancelProbe();
            this.cancelRecovery('scope_changed');
            this.scopeGeneration += 1;
            this.scope = scope;
            this.disconnectedSince = null;
            this.graceUntil = now + (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000);
            this.episode = null;
            this.telemetry = {};
            this.retryAttempt = 0;
            this.registeredDeviceId = null;
            this.stateSince = now;
            this.currentAttempt = null;
            this.phaseStarted = null;
            this.replacementYield = null;
            this.lastCloseAttempt = null;
            this.lastCloseClientGeneration = 0;
            this.diagnosticTimeline.reset();
        }
        if (snapshot.status !== this.status) {
            this.status = snapshot.status;
            this.stateSince = now;
            if (snapshot.status === (/* inlined export .SocketStatus.Connected */"connected")) {
                this.telemetry.last_connected_at = Date.now();
            }
        }
        if (/^d_[A-Za-z0-9_-]{1,255}$/u.test(snapshot.registeredDeviceId ?? '')) {
            this.registeredDeviceId = snapshot.registeredDeviceId;
        }
        if (snapshot.status === (/* inlined export .SocketStatus.Connected */"connected")) {
            this.clearReplacementYield();
            if (this.disconnectedSince !== null) {
                this.telemetry.last_connected_at = Date.now();
                if (this.episode) {
                    const payload = this.createPayload(snapshot, {
                        episode_recovered_at: Date.now(),
                        episode_duration_ms: Math.max(0, Math.round(now - this.disconnectedSince)),
                        recovery_phase: this.telemetry.current_phase ?? null,
                        recovery_report_state: this.episode.reported ? 'scheduled' : 'not_needed'
                    });
                    this.recordPayload('desktop_socket_watchdog_recovered', payload);
                    if (this.episode.reported && this.scope !== null) {
                        this.queueRecovery(payload);
                    }
                }
                this.cancelProbe();
                this.telemetry.retry_attempt = 0;
                this.telemetry.next_retry_at = null;
                this.retryAttempt = 0;
            }
            this.disconnectedSince = null;
            this.episode = null;
            return;
        }
        if (!snapshot.clientPresent || !snapshot.activeContext || snapshot.accountSuspended || snapshot.status !== (/* inlined export .SocketStatus.Reconnecting */"reconnecting")) {
            this.clearReplacementYield();
        }
        if (this.isYielded(snapshot)) {
            return;
        }
        if (scope !== null && this.disconnectedSince === null) {
            this.disconnectedSince = now;
            this.graceUntil = Math.max(this.graceUntil, now + (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000));
            this.episode = {
                id: `${SOCKET_WATCHDOG_RUN_ID}:${++this.episodeCounter}`,
                startedAt: Date.now(),
                firstProbeAt: null,
                lastProbeAt: null,
                successfulProbes: 0,
                failedProbes: 0,
                retryCount: 0,
                reported: false
            };
        }
    }
    queueRecovery(payload) {
        if (this.scope === null) {
            return;
        }
        this.cancelRecovery('superseded');
        this.pendingRecovery = {
            scope: this.scope,
            generation: this.scopeGeneration,
            recoveredAt: external_node_perf_hooks_.performance.now(),
            payload
        };
        this.scheduleRecovery();
    }
    scheduleRecovery() {
        clearTimeout(this.recoveryTimer);
        const delay = this.lastRemoteReport === null ? 0 : Math.max(0, this.lastRemoteReport + (/* inlined export .SOCKET_WATCHDOG_REMOTE_INTERVAL_MS */60000) - external_node_perf_hooks_.performance.now());
        this.recoveryTimer = setTimeout(()=>{
            this.recoveryTimer = undefined;
            const pending = this.pendingRecovery;
            if (!pending) {
                return;
            }
            let snapshot;
            try {
                snapshot = this.readSnapshot?.();
            } catch  {
                this.cancelRecovery('snapshot_unavailable');
                return;
            }
            if (!snapshot || !snapshot.signedIn || !snapshot.demanded || snapshot.scope !== pending.scope || this.scopeGeneration !== pending.generation) {
                this.cancelRecovery('scope_changed');
                return;
            }
            if (this.lastRemoteReport !== null && external_node_perf_hooks_.performance.now() - this.lastRemoteReport < (/* inlined export .SOCKET_WATCHDOG_REMOTE_INTERVAL_MS */60000)) {
                this.scheduleRecovery();
                return;
            }
            this.pendingRecovery = null;
            this.lastRemoteReport = external_node_perf_hooks_.performance.now();
            this.recordPayload('desktop_socket_watchdog_recovered', {
                ...pending.payload,
                recovery_report_state: 'sent',
                recovery_report_delay_ms: Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - pending.recoveredAt))
            }, false, true);
        }, delay);
        this.recoveryTimer.unref();
    }
    cancelRecovery(reason) {
        clearTimeout(this.recoveryTimer);
        this.recoveryTimer = undefined;
        if (this.pendingRecovery) {
            this.recordPayload('desktop_socket_recovery_report_cancelled', {
                run_id: SOCKET_WATCHDOG_RUN_ID,
                pid: process.pid,
                episode_id: this.pendingRecovery.payload.episode_id ?? null,
                recovery_report_state: 'cancelled',
                recovery_report_cancel_reason: reason
            });
            this.pendingRecovery = null;
        }
    }
    async tick() {
        let activeFlight;
        try {
            const snapshot = this.readSnapshot?.();
            if (!snapshot) {
                return;
            }
            const now = external_node_perf_hooks_.performance.now();
            const wallNow = Date.now();
            const elapsed = now - this.lastTick;
            const wallElapsed = wallNow - this.lastWallTick;
            const lag = Math.max(0, Math.round(elapsed - (/* inlined export .SOCKET_WATCHDOG_INTERVAL_MS */60000)));
            this.lastTick = now;
            this.lastWallTick = wallNow;
            // Sleep, a stalled event loop, and wall-clock corrections receive fresh recovery time.
            if (elapsed > (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000) || Math.abs(wallElapsed - elapsed) > (/* inlined export .SOCKET_WATCHDOG_INTERVAL_MS */60000)) {
                this.lastClockDriftAt = wallNow;
                this.graceUntil = now + (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000);
                this.cancelProbe();
            }
            this.synchronize(snapshot);
            this.expireHealthConfirmation(now);
            const online = this.network.online();
            if (online !== true) {
                this.resetHealthConfirmation();
            }
            this.record('desktop_socket_watchdog_checkpoint', snapshot, {
                timer_lag_ms: lag,
                wall_clock_drift_ms: Math.round(wallElapsed - elapsed),
                network_online: online
            });
            if (this.scope && this.isYielded(snapshot)) {
                if (!this.suspended) {
                    this.reportReplacementYield(snapshot, now);
                }
                return;
            }
            if (!this.scope || this.suspended || this.disconnectedSince === null || now < this.graceUntil || this.flight) {
                return;
            }
            const controller = new AbortController();
            const generation = this.generation;
            this.flight = controller;
            activeFlight = controller;
            const health = await this.network.check(snapshot.apiBaseUrl, controller.signal, snapshot.trafficLane);
            const current = this.readSnapshot?.();
            if (current) {
                this.synchronize(current);
            }
            if (!current || generation !== this.generation || controller.signal.aborted || !this.scope || this.suspended || this.disconnectedSince === null) {
                return;
            }
            const onlineAfterProbe = this.network.online();
            const healthy = health.online === true && onlineAfterProbe === true && health.status === 200 && health.error === null;
            this.confirmHealth(healthy);
            if (this.episode) {
                this.episode.firstProbeAt ??= Date.now();
                this.episode.lastProbeAt = Date.now();
                this.episode.successfulProbes += healthy ? 1 : 0;
                this.episode.failedProbes += healthy ? 0 : 1;
            }
            // A newly restored network can become healthy a moment before the existing
            // Socket retry finishes. Require timely successful samples over the recovery
            // window; a delayed or skipped probe cannot establish uninterrupted health.
            const confirmedAt = external_node_perf_hooks_.performance.now();
            const issue = this.healthySince !== null && confirmedAt - this.healthySince >= (/* inlined export .SOCKET_WATCHDOG_HEALTHY_GRACE_MS */120000) && (this.lastIssue === null || confirmedAt - this.lastIssue >= (/* inlined export .SOCKET_WATCHDOG_ISSUE_INTERVAL_MS */900000)) && (this.lastRemoteReport === null || confirmedAt - this.lastRemoteReport >= (/* inlined export .SOCKET_WATCHDOG_REMOTE_INTERVAL_MS */60000));
            if (issue) {
                this.lastIssue = confirmedAt;
                this.lastRemoteReport = confirmedAt;
                if (this.episode) {
                    this.episode.reported = true;
                }
                if (this.pendingRecovery) {
                    this.scheduleRecovery();
                }
            }
            this.record('desktop_socket_watchdog_disconnected', current, {
                timer_lag_ms: lag,
                ...this.healthPayload(health),
                network_online_after_probe: onlineAfterProbe
            }, issue);
        } catch  {
            this.resetHealthConfirmation();
            this.recorder.record({
                id: 'desktop_socket_watchdog_checkpoint',
                layer: 'node',
                level: base_LogLevel.Warning,
                payload: {
                    run_id: SOCKET_WATCHDOG_RUN_ID,
                    pid: process.pid,
                    episode_id: this.episode?.id ?? null,
                    snapshot_available: false
                }
            });
        } finally{
            if (this.flight === activeFlight) {
                this.flight = undefined;
            }
        }
    }
    healthPayload(result) {
        return {
            network_online: result.online,
            node_proxy_configured: result.nodeProxyConfigured,
            chromium_proxy_configured: result.chromiumProxyConfigured,
            api_health_status: result.status,
            api_health_duration_ms: result.durationMs,
            api_health_error: result.error,
            api_health_error_code: result.errorCode
        };
    }
    record(id, snapshot, extra, issue = false) {
        this.recordPayload(id, this.createPayload(snapshot, extra), issue);
    }
    startupPayload(snapshot) {
        const safe = {};
        for (const [key, value] of Object.entries(snapshot.startupDiagnostics ?? {})){
            if (!STARTUP_FIELDS.has(key)) {
                continue;
            }
            if (value === null) {
                safe[key] = value;
            } else if (key === 'startup_phase_code' || key === 'startup_last_failure_phase_code') {
                if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 4) {
                    safe[key] = value;
                }
            } else if (typeof value === 'string') {
                if (key === 'startup_application_build' && /^\d{1,10}$/u.test(value)) {
                    safe[key] = value;
                    continue;
                }
                if (key === 'startup_last_failure_cause_location' && SOCKET_FAILURE_LOCATION.test(value)) {
                    safe[key] = value;
                    continue;
                }
                const allowed = key.endsWith('_phase') ? STARTUP_PHASES : key === 'startup_result' ? STARTUP_RESULTS : key.endsWith('_reason') ? STARTUP_REASONS : key === 'startup_last_failure_code' ? SAFE_ERROR_CODES : key === 'startup_last_failure_cause_code' ? SOCKET_STARTUP_CAUSE_CODES : key === 'startup_last_failure_cause_name' ? SOCKET_STARTUP_CAUSE_NAMES : null;
                if (allowed?.has(value)) {
                    safe[key] = value;
                }
            } else if ([
                'startup_initialized',
                'startup_initialization_pending',
                'startup_start_task_pending',
                'startup_in_flight',
                'startup_last_failure_terminal',
                'startup_retry_pending'
            ].includes(key)) {
                if (typeof value === 'boolean') {
                    safe[key] = value;
                }
            } else if (safeInteger(value) !== null && !key.endsWith('_phase') && key !== 'startup_result' && !key.endsWith('_reason') && key !== 'startup_last_failure_code') {
                if (key !== 'startup_last_failure_http_status' || typeof value === 'number' && value >= 100 && value <= 599) {
                    safe[key] = value;
                }
            }
        }
        return safe;
    }
    createPayload(snapshot, extra) {
        const { reconnect_intent: intent, ...telemetry } = this.telemetry;
        return {
            run_id: SOCKET_WATCHDOG_RUN_ID,
            pid: process.pid,
            process_arch: process.arch,
            node_version: process.versions.node,
            electron_version: process.versions.electron ?? null,
            process_uptime_ms: Math.max(0, Math.round(process.uptime() * 1000)),
            os_uptime_ms: Math.max(0, Math.round((0,external_node_os_namespaceObject.uptime)() * 1000)),
            state: snapshot.status,
            state_age_ms: Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.stateSince)),
            disconnected_duration_ms: this.disconnectedSince === null ? null : Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.disconnectedSince)),
            signed_in: snapshot.signedIn,
            demanded: snapshot.demanded,
            client_present: snapshot.clientPresent,
            active_context: snapshot.activeContext,
            account_suspended: snapshot.accountSuspended,
            session_generation: snapshot.sessionGeneration,
            token_expires_at: snapshot.tokenExpiresAt,
            registered_device_id: this.registeredDeviceId,
            socket_error_code: snapshot.errorCode !== null && SAFE_ERROR_CODES.has(snapshot.errorCode) ? snapshot.errorCode : null,
            os_suspended: this.suspended,
            last_os_resume_at: this.lastResumeAt,
            last_os_suspend_at: this.lastSuspendAt,
            last_clock_drift_at: this.lastClockDriftAt,
            first_health_ok_at: this.firstHealthOkAt,
            last_health_ok_at: this.lastHealthOkAt,
            consecutive_health_confirmations: this.consecutiveHealthConfirmations,
            healthy_duration_ms: this.healthySince === null ? 0 : Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.healthySince)),
            episode_id: this.episode?.id ?? null,
            episode_started_at: this.episode?.startedAt ?? null,
            episode_issue_reported: this.episode?.reported ?? false,
            episode_first_probe_at: this.episode?.firstProbeAt ?? null,
            episode_last_probe_at: this.episode?.lastProbeAt ?? null,
            episode_probe_success_count: this.episode?.successfulProbes ?? 0,
            episode_probe_failure_count: this.episode?.failedProbes ?? 0,
            episode_retry_count: this.episode?.retryCount ?? 0,
            ...this.startupPayload(snapshot),
            ...telemetry,
            connection_intent: snapshot.clientPresent ? intent ?? 'unknown' : snapshot.startupDiagnostics?.startup_in_flight === true ? 'owner_starting' : snapshot.status === (/* inlined export .SocketStatus.Failed */"failed") ? 'owner_failed' : 'no_client',
            diagnostic_timeline_schema: 1,
            diagnostic_timeline: this.diagnosticTimeline.snapshot(),
            phase_age_ms: this.phaseStarted === null ? null : Math.max(0, Math.round(external_node_perf_hooks_.performance.now() - this.phaseStarted)),
            ...extra
        };
    }
    recordPayload(id, payload, issue = false, remote = false) {
        this.recorder.record({
            id,
            layer: 'node',
            level: issue ? base_LogLevel.Error : id === 'desktop_socket_watchdog_disconnected' ? base_LogLevel.Warning : base_LogLevel.Info,
            ...issue ? {
                issue: true
            } : {},
            ...remote ? {
                remote: true
            } : {},
            payload
        });
    }
    constructor(){
        this.diagnosticTimeline = new SocketDiagnosticTimeline();
        this.scope = null;
        this.status = null;
        this.stateSince = 0;
        this.disconnectedSince = null;
        this.graceUntil = 0;
        this.lastTick = 0;
        this.lastWallTick = 0;
        this.lastIssue = null;
        this.generation = 0;
        this.suspended = false;
        this.telemetry = {};
        this.retryAttempt = 0;
        this.lastResumeAt = null;
        this.lastSuspendAt = null;
        this.lastClockDriftAt = null;
        this.registeredDeviceId = null;
        this.healthySince = null;
        this.lastHealthyConfirmation = null;
        this.firstHealthOkAt = null;
        this.lastHealthOkAt = null;
        this.consecutiveHealthConfirmations = 0;
        this.clientGeneration = 0;
        this.currentAttempt = null;
        this.phaseStarted = null;
        this.episodeCounter = 0;
        this.episode = null;
        this.scopeGeneration = 0;
        this.lastRemoteReport = null;
        this.pendingRecovery = null;
        this.replacementYield = null;
        this.lastCloseAttempt = null;
        this.lastCloseClientGeneration = 0;
        this.onSuspend = ()=>{
            this.suspended = true;
            this.lastSuspendAt = Date.now();
            this.cancelProbe();
        };
        this.onResume = ()=>{
            this.suspended = false;
            this.lastResumeAt = Date.now();
            this.graceUntil = external_node_perf_hooks_.performance.now() + (/* inlined export .SOCKET_WATCHDOG_GRACE_MS */120000);
            this.cancelProbe();
        };
    }
}
__decorate([
    inject(RuntimeDiagnosticRecorder),
    __metadata("design:type", typeof RuntimeDiagnosticRecorder === "undefined" ? Object : RuntimeDiagnosticRecorder)
], SocketWatchdog.prototype, "recorder", void 0);
__decorate([
    inject(SocketWatchdogNetwork),
    __metadata("design:type", typeof SocketWatchdogNetwork === "undefined" ? Object : SocketWatchdogNetwork)
], SocketWatchdog.prototype, "network", void 0);
SocketWatchdog = __decorate([
    injectable()
], SocketWatchdog);

;

export { SAFE_DIAGNOSTICS, safeInteger, SAFE_ERROR_CODES, SAFE_TRANSPORT_ERROR_CODES, watchdog_PHASES, RESULTS, ERROR_KINDS, SKIP_REASONS, CANCEL_REASONS, STARTUP_FIELDS, STARTUP_PHASES, STARTUP_RESULTS, STARTUP_REASONS, SocketWatchdog };
