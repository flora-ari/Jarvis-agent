import { getPlatformHostErrorCode } from '../../utils';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_perf_hooks_ from 'node:perf_hooks';





const RUN_ID = (0,external_node_crypto_.randomUUID)();
const MAXIMUM_EVENTS = 16;
const MAXIMUM_COUNT = 0x7fffffff;
const connection_age = (since, now = external_node_perf_hooks_.performance.now())=>since === undefined ? null : Math.max(0, Math.round(now - since));
/** One Host lifetime. No request IDs, params, output, paths or credentials enter snapshots. */ class PlatformHostConnectionDiagnostics {
    spawned(pid) {
        if (typeof pid === 'number' && Number.isSafeInteger(pid) && pid > 0) {
            this.childPid = pid;
        }
    }
    observe(source, error) {
        if (source === 'starting' && this.sequence === 0) {
            this.started = external_node_perf_hooks_.performance.now();
            this.startedAt = Date.now();
        }
        const elapsed = connection_age(this.started);
        const code = getPlatformHostErrorCode(error);
        this.sequence = Math.min(MAXIMUM_COUNT, this.sequence + 1);
        this.firstEvents.set(source, this.firstEvents.get(source) ?? elapsed);
        this.events.push({
            sequence: this.sequence,
            source,
            elapsed_ms: elapsed,
            ...code === undefined ? {} : {
                error_code: code
            }
        });
        if (this.events.length > MAXIMUM_EVENTS) {
            // Retain the beginning and the newest cleanup/exit observations.
            this.events.splice(MAXIMUM_EVENTS / 2, 1);
        }
    }
    request(method) {
        this.writeAttempts = Math.min(MAXIMUM_COUNT, this.writeAttempts + 1);
        if (method === undefined) {
            return;
        }
        this.lastRequest = external_node_perf_hooks_.performance.now();
        this.lastMethod = method;
    }
    written() {
        this.writes = Math.min(MAXIMUM_COUNT, this.writes + 1);
        this.lastWrite = external_node_perf_hooks_.performance.now();
    }
    received() {
        this.messages = Math.min(MAXIMUM_COUNT, this.messages + 1);
        this.lastMessage = external_node_perf_hooks_.performance.now();
    }
    output(stream) {
        if (stream === 'stdout') {
            this.lastStdout = external_node_perf_hooks_.performance.now();
        } else {
            this.lastStderr = external_node_perf_hooks_.performance.now();
        }
    }
    failed(source, pending) {
        if (this.firstFailure) {
            return;
        }
        this.firstFailure = Object.freeze({
            ...this.traffic(pending),
            connection_first_failure_source: source,
            connection_first_failure_sequence: this.sequence,
            connection_first_failure_elapsed_ms: connection_age(this.started)
        });
    }
    snapshot(pending) {
        return {
            connection_schema: 1,
            connection_run_id: RUN_ID,
            connection_instance_id: this.instanceId,
            connection_main_pid: process.pid,
            connection_child_pid: this.childPid,
            connection_started_at: this.startedAt,
            connection_age_ms: connection_age(this.started),
            connection_snapshot_phase: this.firstFailure ? 'first_failure' : 'live',
            ...this.firstFailure ?? this.traffic(pending),
            connection_lifecycle_event_count: this.sequence,
            connection_lifecycle_truncated: this.sequence > this.events.length,
            connection_lifecycle: this.events.map((event)=>({
                    ...event
                })),
            connection_owner_stop_elapsed_ms: this.firstEvents.get('owner_stop') ?? null,
            connection_termination_elapsed_ms: this.firstEvents.get('termination_requested') ?? null,
            connection_exit_elapsed_ms: this.firstEvents.get('process_exit') ?? null,
            connection_close_elapsed_ms: this.firstEvents.get('process_close') ?? null
        };
    }
    traffic(pending) {
        return {
            connection_write_attempt_count: this.writeAttempts,
            connection_write_success_count: this.writes,
            connection_message_received_count: this.messages,
            connection_last_request_age_ms: connection_age(this.lastRequest),
            connection_last_write_age_ms: connection_age(this.lastWrite),
            connection_last_message_age_ms: connection_age(this.lastMessage),
            connection_last_stdout_age_ms: connection_age(this.lastStdout),
            connection_last_stderr_age_ms: connection_age(this.lastStderr),
            connection_last_request_method: this.lastMethod,
            connection_pending_count: pending.count,
            connection_pending_methods: [
                ...pending.methods
            ],
            connection_pending_overflow: pending.overflow,
            connection_oldest_pending_age_ms: pending.oldestAgeMs,
            connection_pending_written_count: pending.writtenCount
        };
    }
    constructor(){
        this.instanceId = (0,external_node_crypto_.randomUUID)();
        this.started = external_node_perf_hooks_.performance.now();
        this.startedAt = Date.now();
        this.childPid = null;
        this.writeAttempts = 0;
        this.writes = 0;
        this.messages = 0;
        this.lastMethod = null;
        this.sequence = 0;
        this.events = [];
        this.firstEvents = new Map();
    }
}

;

export { RUN_ID, MAXIMUM_EVENTS, MAXIMUM_COUNT, connection_age, PlatformHostConnectionDiagnostics };
