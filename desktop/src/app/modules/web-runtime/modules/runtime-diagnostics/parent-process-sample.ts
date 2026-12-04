import * as external_node_util_ from 'node:util';



const SAMPLE_INTERVAL_MS = 500;
const SAMPLE_LIMIT = 120;
const ownData = (value, key)=>{
    if (!value || typeof value !== 'object' || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    return Object.getOwnPropertyDescriptor(value, key)?.value;
};
const ownNumber = (value, key)=>{
    const number = ownData(value, key);
    return typeof number === 'number' ? number : Number.NaN;
};
const parent_process_sample_bounded = (value, maximum)=>{
    if (!Number.isFinite(value) || value < 0) {
        return undefined;
    }
    return Math.min(maximum, Math.round(value));
};
/** Uses Electron's native process metrics without waiting for the child's JS thread. */ class DesktopWebRuntimeParentProcessSampler {
    constructor(child, readMetrics){
        this.child = child;
        this.readMetrics = readMetrics;
        this.dueAt = performance.now() + SAMPLE_INTERVAL_MS;
        this.sampledAt = performance.now();
        this.sampleCount = 0;
        this.maximumLagMs = 0;
        this.sample = {
            status: 'unavailable',
            sampleCount: 0,
            sampleAgeMs: 0,
            mainEventLoopLagMs: 0
        };
        this.takeSample();
        this.timer = setInterval(()=>{
            this.maximumLagMs = Math.max(this.maximumLagMs, performance.now() - this.dueAt);
            this.dueAt = performance.now() + SAMPLE_INTERVAL_MS;
            this.takeSample();
            if (this.sampleCount >= SAMPLE_LIMIT) {
                this.stop();
            }
        }, SAMPLE_INTERVAL_MS);
        this.timer.unref();
    }
    capture(refresh = false) {
        this.maximumLagMs = Math.max(this.maximumLagMs, performance.now() - this.dueAt);
        if (refresh) {
            this.takeSample();
        }
        return Object.freeze({
            ...this.sample,
            sampleAgeMs: parent_process_sample_bounded(performance.now() - this.sampledAt, 60000) ?? 0,
            mainEventLoopLagMs: parent_process_sample_bounded(Math.max(0, this.maximumLagMs), 60000) ?? 0
        });
    }
    stop() {
        clearInterval(this.timer);
    }
    takeSample() {
        if (this.sampleCount >= SAMPLE_LIMIT || this.sample.status === 'identity_changed') {
            return;
        }
        this.sampleCount += 1;
        let status = 'unavailable';
        try {
            const pid = this.child.pid;
            const metrics = pid === undefined ? undefined : this.readMetrics();
            let metric;
            if (Array.isArray(metrics) && !external_node_util_.types.isProxy(metrics)) {
                for(let index = 0; index < Math.min(metrics.length, 1024); index += 1){
                    const candidate = ownData(metrics, String(index));
                    if (ownData(candidate, 'pid') === pid) {
                        metric = candidate;
                        break;
                    }
                }
            }
            const creationTime = ownNumber(metric, 'creationTime');
            if (ownData(metric, 'type') === 'Utility' && Number.isFinite(creationTime)) {
                if (this.creationTime !== undefined && this.creationTime !== creationTime) {
                    status = 'identity_changed';
                } else {
                    this.creationTime = creationTime;
                    this.sampledAt = performance.now();
                    this.sample = {
                        status: 'collected',
                        sampleCount: this.sampleCount,
                        sampleAgeMs: 0,
                        mainEventLoopLagMs: 0,
                        ...this.projectMetric(metric)
                    };
                    return;
                }
            }
        } catch  {
            status = 'failed';
        }
        this.sample = {
            ...this.sample,
            status,
            sampleCount: this.sampleCount
        };
    }
    projectMetric(metric) {
        const cpu = ownData(metric, 'cpu');
        const memory = ownData(metric, 'memory');
        const fields = {
            cpuPercent: parent_process_sample_bounded(ownNumber(cpu, 'percentCPUUsage'), 10000),
            cumulativeCpuMs: parent_process_sample_bounded(ownNumber(cpu, 'cumulativeCPUUsage') * 1000, 86400000),
            workingSetMb: parent_process_sample_bounded(ownNumber(memory, 'workingSetSize') / 1024, 1048576),
            peakWorkingSetMb: parent_process_sample_bounded(ownNumber(memory, 'peakWorkingSetSize') / 1024, 1048576)
        };
        return Object.fromEntries(Object.entries(fields).filter(([, value])=>value !== undefined));
    }
}

;

export { SAMPLE_INTERVAL_MS, SAMPLE_LIMIT, ownData, ownNumber, parent_process_sample_bounded, DesktopWebRuntimeParentProcessSampler };
