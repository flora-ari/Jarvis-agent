import * as external_node_util_ from 'node:util';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_diagnostics_channel_ from 'node:diagnostics_channel';
import * as __wp_7030 from 'node:net';






const PHASE_EVENT_LIMIT = 2048;
const DEPTH_LIMIT = 64;
const requireChannels = [
    'tracing:module.require:start',
    'tracing:module.require:end',
    'tracing:module.require:error'
];
const nextPath = (path)=>{
    const normalized = path.replaceAll('\\', '/');
    const marker = '/node_modules/next/';
    const offset = normalized.lastIndexOf(marker);
    const value = offset < 0 ? undefined : `next/${normalized.slice(offset + marker.length)}`;
    if (!value || value.length > 512 || !/^[A-Za-z0-9_./@-]+$/u.test(value)) {
        return undefined;
    }
    return value;
};
const readModuleIdentity = (message)=>{
    if (!message || typeof message !== 'object' || external_node_util_.types.isProxy(message)) {
        return undefined;
    }
    const id = Object.getOwnPropertyDescriptor(message, 'id')?.value;
    const parent = Object.getOwnPropertyDescriptor(message, 'parentFilename')?.value;
    if (typeof id !== 'string' || typeof parent !== 'string' || id.length > 512) {
        return undefined;
    }
    const parentPath = nextPath(parent);
    const normalizedId = id.replaceAll('\\', '/');
    const modulePath = normalizedId === 'next' || normalizedId.startsWith('next/') ? normalizedId : parentPath && normalizedId.startsWith('.') ? external_node_path_.posix.normalize(external_node_path_.posix.join(external_node_path_.posix.dirname(parentPath), normalizedId)) : nextPath(normalizedId);
    if (!modulePath || !/^(?:next|next\/[A-Za-z0-9_./@-]+)$/u.test(modulePath) || modulePath.split('/').some((part)=>part === '..')) {
        return undefined;
    }
    const digest = (value)=>(0,external_node_crypto_.createHash)('sha256').update(value).digest('hex').slice(0, 7);
    return {
        idHash: digest(modulePath),
        parentHash: digest(parentPath ?? 'runtime-host')
    };
};
/** Observation-only Node channels; no loader wrapping or additional module resolution. */ class DesktopWebRuntimeStartupModuleDiagnostics {
    constructor(post){
        this.post = post;
        this.frames = [];
        this.contexts = new WeakMap();
        this.count = 0;
        this.phaseCounts = new Map();
        this.exhaustedPhases = new Set();
        this.active = false;
        this.closed = false;
        this.observe = (message, name)=>{
            if (!this.active || this.closed || !this.phase) {
                return;
            }
            try {
                if (name === requireChannels[0]) {
                    const identity = readModuleIdentity(message);
                    if (!identity) {
                        return;
                    }
                    if (this.frames.length >= DEPTH_LIMIT) {
                        this.publish({
                            phase: this.phase,
                            state: 'limit_reached',
                            sequence: this.count + 1,
                            depth: DEPTH_LIMIT,
                            elapsedMs: 0
                        });
                        this.exhaustCurrentPhase();
                        return;
                    }
                    const frame = {
                        ...identity,
                        startedAt: performance.now()
                    };
                    this.frames.push(frame);
                    this.contexts.set(message, frame);
                    this.publishFrame('pending', frame);
                    return;
                }
                if (!message || typeof message !== 'object' || external_node_util_.types.isProxy(message)) {
                    return;
                }
                const frame = this.contexts.get(message);
                if (!frame) {
                    return;
                }
                if (name === requireChannels[2]) {
                    frame.threw = true;
                    this.publishFrame('threw', frame);
                    return;
                }
                this.contexts.delete(message);
                const index = this.frames.indexOf(frame);
                if (index >= 0) {
                    this.frames.splice(index, 1);
                }
                const current = this.frames.at(-1);
                this.publishFrame(current ? 'pending' : frame.threw ? 'threw' : 'returned', current ?? frame);
            } catch  {
            // A diagnostics_channel subscriber must never throw into Node's loader.
            }
        };
        try {
            for (const name of requireChannels){
                (0,external_node_diagnostics_channel_.subscribe)(name, this.observe);
            }
        } catch  {
            this.dispose();
        }
    }
    setPhase(phase) {
        if (this.phase !== phase) {
            this.frames.length = 0;
            this.contexts = new WeakMap();
        }
        this.phase = phase;
        this.active = phase !== undefined && !this.exhaustedPhases.has(phase);
    }
    dispose() {
        if (this.closed) {
            return;
        }
        this.closed = true;
        this.active = false;
        this.frames.length = 0;
        this.contexts = new WeakMap();
        for (const name of requireChannels){
            try {
                (0,external_node_diagnostics_channel_.unsubscribe)(name, this.observe);
            } catch  {
            // Optional Node channel disposal must preserve normal process shutdown.
            }
        }
    }
    publishFrame(state, frame) {
        if (!this.phase) {
            return;
        }
        this.publish({
            phase: this.phase,
            state,
            idHash: frame.idHash,
            parentHash: frame.parentHash,
            sequence: this.count + 1,
            depth: this.frames.length,
            elapsedMs: Math.min(60000, Math.max(0, Math.round(performance.now() - frame.startedAt)))
        });
    }
    publish(snapshot) {
        if (this.exhaustedPhases.has(snapshot.phase) || this.closed) {
            return;
        }
        const phaseCount = (this.phaseCounts.get(snapshot.phase) ?? 0) + 1;
        this.phaseCounts.set(snapshot.phase, phaseCount);
        this.count += 1;
        try {
            this.post(phaseCount === PHASE_EVENT_LIMIT ? {
                ...snapshot,
                state: 'limit_reached'
            } : snapshot);
        } catch  {
        // Best-effort IPC must never affect the original require result.
        }
        if (phaseCount === PHASE_EVENT_LIMIT) {
            this.exhaustCurrentPhase();
        }
    }
    exhaustCurrentPhase() {
        if (this.phase) {
            this.exhaustedPhases.add(this.phase);
        }
        this.active = false;
        this.frames.length = 0;
        this.contexts = new WeakMap();
    }
}

// EXTERNAL MODULE: external "node:net"
var external_node_net_ = __wp_7030;
;

export { PHASE_EVENT_LIMIT, DEPTH_LIMIT, requireChannels, nextPath, readModuleIdentity, DesktopWebRuntimeStartupModuleDiagnostics, external_node_net_ };
