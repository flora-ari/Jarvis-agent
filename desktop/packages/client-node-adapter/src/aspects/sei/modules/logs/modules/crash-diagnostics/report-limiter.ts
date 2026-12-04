import * as external_node_crypto_ from 'node:crypto';



const CRASH_REPORT_WINDOW_MS = 60000;
const CRASH_REPORT_MAX_SIGNATURES = 64;
/** Limits remote work before Sentry delivery, resource sampling, or archive preparation. */ class CrashReportLimiter {
    constructor(onSummary){
        this.onSummary = onSummary;
        this.windows = new Map();
        this.overflow = new Map();
    }
    observe(input) {
        const now = performance.now();
        const timestamp = Date.now();
        const key = JSON.stringify([
            input.environment,
            input.signature
        ]);
        for (const window of this.windows.values()){
            if (now >= window.expiresAt) {
                this.finish(window);
            }
        }
        for (const window of this.overflow.values()){
            if (now >= window.expiresAt) {
                this.finish(window);
            }
        }
        if (this.fatalWindow && now >= this.fatalWindow.expiresAt) {
            this.finish(this.fatalWindow);
        }
        if (input.id === 'electron_main_crashed') {
            if (this.fatalWindow) {
                return this.repeat(this.fatalWindow, timestamp);
            }
            const window = this.createWindow(input, now, timestamp, false);
            this.fatalWindow = window;
            this.schedule(window);
            return this.decision(window, true);
        }
        const existing = this.windows.get(key);
        if (existing) {
            return this.repeat(existing, timestamp);
        }
        if (this.windows.size >= CRASH_REPORT_MAX_SIGNATURES) {
            const existingOverflow = this.overflow.get(input.environment);
            if (existingOverflow) {
                return this.repeat(existingOverflow, timestamp);
            }
            const overflow = this.createWindow({
                ...input,
                id: 'multiple_crash_signatures',
                payload: {}
            }, now, timestamp, true);
            this.overflow.set(input.environment, overflow);
            this.schedule(overflow);
            return this.decision(overflow, false);
        }
        const window = this.createWindow(input, now, timestamp, false);
        this.windows.set(key, window);
        this.schedule(window);
        return this.decision(window, true);
    }
    /** Flushes final counts best effort without creating another crash Issue or archive. */ dispose() {
        for (const window of this.windows.values()){
            this.finish(window);
        }
        for (const window of this.overflow.values()){
            this.finish(window);
        }
        if (this.fatalWindow) {
            this.finish(this.fatalWindow);
        }
    }
    createWindow(input, now, timestamp, capacityLimited) {
        return {
            input,
            crashReportId: (0,external_node_crypto_.randomUUID)().replaceAll('-', ''),
            expiresAt: now + CRASH_REPORT_WINDOW_MS,
            firstOccurredAt: timestamp,
            lastOccurredAt: timestamp,
            occurrences: 1,
            capacityLimited
        };
    }
    schedule(window) {
        window.timer = setTimeout(()=>this.finish(window), CRASH_REPORT_WINDOW_MS);
        window.timer.unref?.();
    }
    repeat(window, timestamp) {
        window.occurrences = Math.min(Number.MAX_SAFE_INTEGER, window.occurrences + 1);
        window.lastOccurredAt = timestamp;
        return this.decision(window, false);
    }
    decision(window, report) {
        return {
            report,
            crashReportId: window.crashReportId,
            occurrences: window.occurrences,
            capacityLimited: window.capacityLimited
        };
    }
    finish(window) {
        if (window.capacityLimited) {
            if (this.overflow.get(window.input.environment) !== window) {
                return;
            }
            this.overflow.delete(window.input.environment);
        } else if (window.input.id === 'electron_main_crashed') {
            if (this.fatalWindow !== window) {
                return;
            }
            this.fatalWindow = undefined;
        } else {
            const key = JSON.stringify([
                window.input.environment,
                window.input.signature
            ]);
            if (this.windows.get(key) !== window) {
                return;
            }
            this.windows.delete(key);
        }
        clearTimeout(window.timer);
        const suppressed = window.occurrences - (window.capacityLimited ? 0 : 1);
        if (suppressed === 0) {
            return;
        }
        this.onSummary({
            id: window.input.id,
            payload: window.input.payload,
            environment: window.input.environment,
            crashReportId: window.crashReportId,
            occurrences: window.occurrences,
            suppressed,
            firstOccurredAt: window.firstOccurredAt,
            lastOccurredAt: window.lastOccurredAt,
            capacityLimited: window.capacityLimited
        });
    }
}

;

export { CRASH_REPORT_WINDOW_MS, CRASH_REPORT_MAX_SIGNATURES, CrashReportLimiter };
