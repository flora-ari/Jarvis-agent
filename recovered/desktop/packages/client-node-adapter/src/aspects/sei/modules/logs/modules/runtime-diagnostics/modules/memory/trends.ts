import { MEMORY_GROWTH_MIN_BYTES } from './consts';
import { MEMORY_SLOW_LEAK_LONG_MIN_BYTES } from './consts';
import { MEMORY_SLOW_LEAK_SHORT_MIN_BYTES } from './consts';
import { MEMORY_HIGH_WATERMARK_TOTAL_CRITICAL_BYTES } from './consts';
import { MEMORY_HIGH_WATERMARK_TOTAL_WARNING_BYTES } from './consts';
import { MEMORY_HIGH_WATERMARK_HEAP_BYTES } from './consts';
import { MEMORY_HIGH_WATERMARK_ROLE_BYTES } from './consts';



const SLOW_LEAK_SHORT_BUCKETS = (/* inlined export .MEMORY_SLOW_LEAK_SHORT_WINDOW_MINUTES */120) / (/* inlined export .MEMORY_SLOW_LEAK_BUCKET_MINUTES */10);
const SLOW_LEAK_LONG_BUCKETS = (/* inlined export .MEMORY_SLOW_LEAK_LONG_WINDOW_MINUTES */360) / (/* inlined export .MEMORY_SLOW_LEAK_BUCKET_MINUTES */10);
const PRIMARY_FOOTPRINT_METRICS = new Set([
    'phys_footprint_bytes',
    'private_bytes',
    'working_set_bytes',
    'rss_bytes'
]);
/** Tracks 30-min rapid growth, 6-hour slow leaks, and sustained high watermarks. */ class MemoryTrends {
    clear() {
        this.entries.clear();
        this.watermarkStreaks.clear();
    }
    observe(values, sampledAt) {
        const minute = Math.floor(sampledAt / 60000);
        const minimumMinute = minute - (/* inlined export .MEMORY_GROWTH_WINDOW_MINUTES */30);
        const slowBucket = Math.floor(sampledAt / ((/* inlined export .MEMORY_SLOW_LEAK_BUCKET_MINUTES */10) * 60000));
        const minimumSlowBucket = slowBucket - SLOW_LEAK_LONG_BUCKETS;
        for (const [key, trend] of this.entries){
            const lastMinute = trend.floors.at(-1)?.bucket ?? -1;
            const lastSlowBucket = trend.slowBuckets.at(-1)?.bucket ?? -1;
            if (lastMinute < minimumMinute && lastSlowBucket < minimumSlowBucket) {
                this.entries.delete(key);
            }
        }
        for (const value of values){
            // Ignore cold-start warmup samples so initial GPU/process ramp does not poison
            // rapid_growth / slow_leak baselines. High watermarks are evaluated independently.
            if (sampledAt - value.creationTime < (/* inlined export .MEMORY_GROWTH_WARMUP_MS */300000)) {
                continue;
            }
            const key = `${value.pid}:${value.creationTime}:${value.metric}`;
            let trend = this.entries.get(key);
            if (!trend) {
                if (this.entries.size >= (/* inlined export .MEMORY_MAX_AGGREGATES */128)) {
                    continue;
                }
                trend = {
                    value,
                    floors: [],
                    slowBuckets: []
                };
                this.entries.set(key, trend);
            }
            trend.value = value;
            if (trend.floors.at(-1) && minute < trend.floors.at(-1).bucket) {
                // Wall-clock correction invalidates this history instead of manufacturing growth.
                trend.floors.length = 0;
            }
            while(trend.floors[0] && trend.floors[0].bucket < minimumMinute){
                trend.floors.shift();
            }
            const lastMinute = trend.floors.at(-1);
            if (lastMinute?.bucket === minute) {
                lastMinute.minimum = Math.min(lastMinute.minimum, value.value);
            } else {
                trend.floors.push({
                    bucket: minute,
                    minimum: value.value
                });
            }
            while(trend.floors.length > (/* inlined export .MEMORY_GROWTH_WINDOW_MINUTES */30) + 1){
                trend.floors.shift();
            }
            if (trend.slowBuckets.at(-1) && slowBucket < trend.slowBuckets.at(-1).bucket) {
                trend.slowBuckets.length = 0;
            }
            while(trend.slowBuckets[0] && trend.slowBuckets[0].bucket < minimumSlowBucket){
                trend.slowBuckets.shift();
            }
            const lastSlow = trend.slowBuckets.at(-1);
            if (lastSlow?.bucket === slowBucket) {
                lastSlow.minimum = Math.min(lastSlow.minimum, value.value);
            } else {
                trend.slowBuckets.push({
                    bucket: slowBucket,
                    minimum: value.value
                });
            }
            while(trend.slowBuckets.length > SLOW_LEAK_LONG_BUCKETS + 1){
                trend.slowBuckets.shift();
            }
        }
    }
    suspected(sampledAt) {
        const currentMinute = Math.floor(sampledAt / 60000);
        const results = [];
        for (const { value, floors } of this.entries.values()){
            if (floors.length < (/* inlined export .MEMORY_GROWTH_WINDOW_MINUTES */30) + 1 || floors.at(-1)?.bucket !== currentMinute) {
                continue;
            }
            const baseline = Math.min(...floors.slice(0, (/* inlined export .MEMORY_GROWTH_FLOOR_MINUTES */5)).map((entry)=>entry.minimum));
            const recent = Math.min(...floors.slice(-(/* inlined export .MEMORY_GROWTH_FLOOR_MINUTES */5)).map((entry)=>entry.minimum));
            const growth = recent - baseline;
            if (growth < MEMORY_GROWTH_MIN_BYTES || growth < baseline * (/* inlined export .MEMORY_GROWTH_MIN_RATIO */0.5)) {
                continue;
            }
            results.push({
                pid: value.pid,
                creation_time: value.creationTime,
                role: value.role,
                metric: value.metric,
                baseline_floor_bytes: baseline,
                recent_floor_bytes: recent,
                floor_growth_bytes: growth,
                window_minutes: (/* inlined export .MEMORY_GROWTH_WINDOW_MINUTES */30)
            });
        }
        return results;
    }
    slowLeaks(sampledAt) {
        const currentBucket = Math.floor(sampledAt / ((/* inlined export .MEMORY_SLOW_LEAK_BUCKET_MINUTES */10) * 60000));
        const results = [];
        for (const { value, slowBuckets } of this.entries.values()){
            if (slowBuckets.length < SLOW_LEAK_SHORT_BUCKETS + 1 || slowBuckets.at(-1)?.bucket !== currentBucket) {
                continue;
            }
            const longWindowStart = currentBucket - SLOW_LEAK_LONG_BUCKETS;
            const firstBucket = slowBuckets[0];
            if (slowBuckets.length >= SLOW_LEAK_LONG_BUCKETS + 1 && firstBucket.bucket <= longWindowStart) {
                const baseline = Math.min(...slowBuckets.slice(0, 3).map((entry)=>entry.minimum));
                const recent = Math.min(...slowBuckets.slice(-3).map((entry)=>entry.minimum));
                const growth = recent - baseline;
                if (growth >= MEMORY_SLOW_LEAK_LONG_MIN_BYTES) {
                    results.push({
                        pid: value.pid,
                        creation_time: value.creationTime,
                        role: value.role,
                        metric: value.metric,
                        baseline_floor_bytes: baseline,
                        recent_floor_bytes: recent,
                        floor_growth_bytes: growth,
                        window_minutes: (/* inlined export .MEMORY_SLOW_LEAK_LONG_WINDOW_MINUTES */360),
                        reason: 'sustained_6h'
                    });
                    continue;
                }
            }
            const shortWindow = slowBuckets.slice(-(SLOW_LEAK_SHORT_BUCKETS + 1));
            if (shortWindow.length < SLOW_LEAK_SHORT_BUCKETS + 1 || shortWindow.at(-1).bucket - shortWindow[0].bucket < SLOW_LEAK_SHORT_BUCKETS) {
                continue;
            }
            const baseline = Math.min(...shortWindow.slice(0, 2).map((entry)=>entry.minimum));
            const recent = Math.min(...shortWindow.slice(-2).map((entry)=>entry.minimum));
            const growth = recent - baseline;
            if (growth < MEMORY_SLOW_LEAK_SHORT_MIN_BYTES) {
                continue;
            }
            let rises = 0;
            for(let step = 0; step < (/* inlined export .MEMORY_SLOW_LEAK_MONOTONIC_STEPS */6); step += 1){
                const currentIndex = shortWindow.length - 1 - step * 2;
                const previousIndex = currentIndex - 2;
                if (previousIndex < 0) {
                    break;
                }
                if (shortWindow[currentIndex].minimum > shortWindow[previousIndex].minimum) {
                    rises += 1;
                }
            }
            if (rises >= (/* inlined export .MEMORY_SLOW_LEAK_MONOTONIC_MIN_INCREASES */5)) {
                results.push({
                    pid: value.pid,
                    creation_time: value.creationTime,
                    role: value.role,
                    metric: value.metric,
                    baseline_floor_bytes: baseline,
                    recent_floor_bytes: recent,
                    floor_growth_bytes: growth,
                    window_minutes: (/* inlined export .MEMORY_SLOW_LEAK_SHORT_WINDOW_MINUTES */120),
                    reason: 'monotonic_2h'
                });
            }
        }
        return results;
    }
    evaluateHighWatermarks(input) {
        const activeKeys = new Set();
        const breaches = [];
        const check = (key, breached, build)=>{
            activeKeys.add(key);
            if (!breached) {
                this.watermarkStreaks.delete(key);
                return;
            }
            const nextStreak = (this.watermarkStreaks.get(key) ?? 0) + 1;
            this.watermarkStreaks.set(key, nextStreak);
            if (nextStreak >= (/* inlined export .MEMORY_HIGH_WATERMARK_CONSECUTIVE_SAMPLES */3)) {
                breaches.push(build(nextStreak));
            }
        };
        if (input.totalBytes !== undefined && input.totalMetric) {
            const totalBytes = input.totalBytes;
            const totalMetric = input.totalMetric;
            const critical = totalBytes >= MEMORY_HIGH_WATERMARK_TOTAL_CRITICAL_BYTES;
            const warning = totalBytes >= MEMORY_HIGH_WATERMARK_TOTAL_WARNING_BYTES;
            check('total:critical', critical, (streak)=>({
                    scope: 'total',
                    severity: 'critical',
                    metric: totalMetric,
                    current_bytes: totalBytes,
                    threshold_bytes: MEMORY_HIGH_WATERMARK_TOTAL_CRITICAL_BYTES,
                    consecutive_samples: streak
                }));
            if (!critical) {
                check('total:warning', warning, (streak)=>({
                        scope: 'total',
                        severity: 'warning',
                        metric: totalMetric,
                        current_bytes: totalBytes,
                        threshold_bytes: MEMORY_HIGH_WATERMARK_TOTAL_WARNING_BYTES,
                        consecutive_samples: streak
                    }));
            }
        }
        const bestProcessMetricByPid = new Map();
        for (const value of input.values){
            if (PRIMARY_FOOTPRINT_METRICS.has(value.metric)) {
                const pidKey = `${value.pid}:${value.creationTime}`;
                const existing = bestProcessMetricByPid.get(pidKey);
                if (!existing || value.metric === 'phys_footprint_bytes' && existing.metric !== 'phys_footprint_bytes' || value.metric === 'private_bytes' && existing.metric !== 'phys_footprint_bytes' && existing.metric !== 'private_bytes') {
                    bestProcessMetricByPid.set(pidKey, value);
                }
            }
            if (value.metric === 'heap_used_bytes') {
                const threshold = MEMORY_HIGH_WATERMARK_HEAP_BYTES[value.role];
                if (threshold !== undefined) {
                    check(`heap:${value.pid}:${value.creationTime}`, value.value >= threshold, (streak)=>({
                            scope: 'process',
                            severity: 'warning',
                            pid: value.pid,
                            creation_time: value.creationTime,
                            role: value.role,
                            metric: value.metric,
                            current_bytes: value.value,
                            threshold_bytes: threshold,
                            consecutive_samples: streak
                        }));
                }
            }
        }
        for (const value of bestProcessMetricByPid.values()){
            const threshold = MEMORY_HIGH_WATERMARK_ROLE_BYTES[value.role];
            if (threshold === undefined) {
                continue;
            }
            check(`proc:${value.pid}:${value.creationTime}`, value.value >= threshold, (streak)=>({
                    scope: 'process',
                    severity: value.value >= threshold * 1.5 ? 'critical' : 'warning',
                    pid: value.pid,
                    creation_time: value.creationTime,
                    role: value.role,
                    metric: value.metric,
                    current_bytes: value.value,
                    threshold_bytes: threshold,
                    consecutive_samples: streak
                }));
        }
        for (const key of this.watermarkStreaks.keys()){
            if (!activeKeys.has(key)) {
                this.watermarkStreaks.delete(key);
            }
        }
        return breaches;
    }
    constructor(){
        this.entries = new Map();
        this.watermarkStreaks = new Map();
    }
}

;

export { SLOW_LEAK_SHORT_BUCKETS, SLOW_LEAK_LONG_BUCKETS, PRIMARY_FOOTPRINT_METRICS, MemoryTrends };
