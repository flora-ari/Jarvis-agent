import { extractWebCounterSnapshot } from './utils';
import { sanitizeMemoryEventId } from './utils';
import { DESKTOP_MEMORY_RUN_ID } from './consts';
import { memoryObservationPayload } from './utils';
import { base_LogLevel } from '../../../../../../../../../../platform-interface/contract/base';
import { MEMORY_GROWTH_COOLDOWN_MS } from './consts';
import { boundedMemoryRecords } from './utils';
import { MEMORY_SLOW_LEAK_COOLDOWN_MS } from './consts';
import { MEMORY_HIGH_WATERMARK_COOLDOWN_MS } from './consts';
import { sanitizeMemoryRoute } from './utils';
import { classifyUnresolvedMemorySurface } from './utils';
import { memoryInteger } from './utils';
import { classifyFrameOrigin } from './utils';
import { memoryTimestamp } from './utils';
import { memoryKiBToBytes } from './utils';
import { memoryProcessRole } from './utils';
import { memoryAggregatePayload } from './utils';
import { MemoryTrends } from './trends';
import { RuntimeDiagnosticRecorder } from '../recorder/index';
import { CLIENT_NODE_SHELL } from '../../../../../../../../consts/identifiers';
import { CLIENT_NODE_MEMORY_DIAGNOSTICS } from '../../../../../../../../consts/identifiers';
import { CLIENT_NODE_RUNTIME_WATCHER } from '../../../../../../../../consts/identifiers';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, optional as optional_optional, injectable } from 'inversify';












const ROLE_PRIORITY = {
    native_host: 0,
    web_runtime: 1,
    main: 2,
    renderer: 3,
    gpu: 4,
    utility: 5,
    other: 6
};
class MemoryDiagnostics {
    start() {
        if (this.running) {
            return;
        }
        this.running = true;
        this.generation += 1;
        this.windowStartedAt = Date.now();
        this.sample();
    }
    dispose() {
        this.running = false;
        this.generation += 1;
        clearTimeout(this.timer);
        this.timer = undefined;
        this.aggregates.clear();
        this.trends.clear();
        this.latestWebCounters.clear();
        this.eventCounts10m.clear();
        this.lastHighWatermarkSeverity = undefined;
        this.windowSampleCount = 0;
    }
    observeLogEvent(id, payload) {
        if (!id) {
            return;
        }
        if (id === 'desktop_memory_web_counters') {
            const snapshot = extractWebCounterSnapshot(payload, Date.now());
            if (!snapshot) {
                return;
            }
            if (!this.latestWebCounters.has(snapshot.key) && this.latestWebCounters.size >= (/* inlined export .MEMORY_MAX_WEB_COUNTERS */32)) {
                const oldestKey = this.latestWebCounters.keys().next().value;
                if (oldestKey !== undefined) {
                    this.latestWebCounters.delete(oldestKey);
                }
            }
            this.latestWebCounters.set(snapshot.key, snapshot);
            return;
        }
        if (id.startsWith('desktop_memory_')) {
            return;
        }
        const eventId = sanitizeMemoryEventId(id);
        if (!eventId) {
            return;
        }
        const existing = this.eventCounts10m.get(eventId);
        if (existing !== undefined) {
            this.eventCounts10m.set(eventId, existing + 1);
            return;
        }
        if (this.eventCounts10m.size < (/* inlined export .MEMORY_MAX_EVENT_TYPES */256)) {
            this.eventCounts10m.set(eventId, 1);
        }
    }
    async sample() {
        if (!this.running || this.sampling) {
            return;
        }
        this.sampling = true;
        const generation = this.generation;
        const sampledAt = Date.now();
        const sequence = ++this.sequence;
        const sampleId = `${DESKTOP_MEMORY_RUN_ID}:${sequence}`;
        try {
            const surfaces = this.collectSurfaces();
            const processResult = this.collectProcesses(surfaces);
            const mainHeap = this.collectMainHeap();
            const mainResources = this.collectMainResources();
            const auxiliary = await this.collectAuxiliary(sampleId);
            if (!this.running || generation !== this.generation) {
                return;
            }
            const currentProcesses = this.collectProcesses(new Map(), false).processes;
            const stablePids = new Set(processResult.processes.filter((entry)=>currentProcesses.some((current)=>current.pid === entry.pid && current.creation_time === entry.creation_time)).map((entry)=>entry.pid));
            const observations = auxiliary.observations.slice(0, (/* inlined export .MEMORY_MAX_OBSERVATIONS */128)).map(memoryObservationPayload);
            const measuredWorkingSet = processResult.processes.filter((entry)=>entry.working_set_bytes !== undefined);
            const measuredPhysFootprint = processResult.processes.filter((entry)=>entry.phys_footprint_bytes !== undefined);
            const measuredPrivateBytes = processResult.processes.filter((entry)=>entry.private_bytes !== undefined);
            const totalFootprint = this.resolveTotalFootprint(processResult.processes, observations, measuredPhysFootprint, measuredPrivateBytes, measuredWorkingSet);
            const payload = {
                schema_version: 2,
                app_run_id: DESKTOP_MEMORY_RUN_ID,
                sample_id: sampleId,
                sample_seq: sequence,
                sampled_at: sampledAt,
                uptime_ms: Math.round(process.uptime() * 1000),
                collection_duration_ms: Math.max(0, Date.now() - sampledAt),
                sample_interval_ms: sampledAt < this.detailUntil ? (/* inlined export .MEMORY_DETAIL_INTERVAL_MS */10000) : (/* inlined export .MEMORY_SAMPLE_INTERVAL_MS */60000),
                process_metrics_status: processResult.status,
                auxiliary_status: auxiliary.status,
                process_count: processResult.total,
                process_limit_reached: processResult.total > (/* inlined export .MEMORY_MAX_PROCESSES */64),
                observation_limit_reached: auxiliary.observations.length > (/* inlined export .MEMORY_MAX_OBSERVATIONS */128),
                // Working sets include shared pages. This is deliberately not named total memory.
                working_set_sum_status: measuredWorkingSet.length === 0 ? 'unavailable' : measuredWorkingSet.length < processResult.total ? 'partial' : 'ok',
                working_set_measured_process_count: measuredWorkingSet.length,
                ...measuredWorkingSet.length > 0 ? {
                    working_set_sum_bytes: measuredWorkingSet.reduce((sum, entry)=>sum + entry.working_set_bytes, 0)
                } : {},
                ...measuredPhysFootprint.length > 0 ? {
                    phys_footprint_sum_status: measuredPhysFootprint.length < processResult.total ? 'partial' : 'ok',
                    phys_footprint_measured_process_count: measuredPhysFootprint.length,
                    phys_footprint_sum_bytes: measuredPhysFootprint.reduce((sum, entry)=>sum + entry.phys_footprint_bytes, 0)
                } : {},
                ...measuredPrivateBytes.length > 0 ? {
                    private_bytes_sum_status: measuredPrivateBytes.length < processResult.total ? 'partial' : 'ok',
                    private_bytes_measured_process_count: measuredPrivateBytes.length,
                    private_bytes_sum_bytes: measuredPrivateBytes.reduce((sum, entry)=>sum + entry.private_bytes, 0)
                } : {},
                processes: processResult.processes.map((entry)=>({
                        ...entry,
                        surfaces: entry.surfaces.map((surface)=>({
                                ...surface
                            }))
                    })),
                main_heap: mainHeap,
                main_resources: {
                    ...mainResources
                },
                observations
            };
            this.recorder.record({
                id: 'desktop_memory_sample',
                layer: 'node',
                level: base_LogLevel.Info,
                payload
            });
            const values = this.trendValues(processResult.processes, mainHeap, observations, stablePids);
            this.aggregate(values, sampledAt);
            this.trends.observe(values, sampledAt);
            const suspects = this.trends.suspected(sampledAt);
            if (suspects.length > 0 && sampledAt >= this.nextGrowthReportAt) {
                this.nextGrowthReportAt = sampledAt + MEMORY_GROWTH_COOLDOWN_MS;
                this.detailUntil = Math.max(this.detailUntil, sampledAt + (/* inlined export .MEMORY_DETAIL_DURATION_MS */600000));
                const boundedSuspects = boundedMemoryRecords(suspects.map((entry)=>({
                        ...entry
                    })));
                this.recorder.record({
                    id: 'desktop_memory_growth_suspected',
                    layer: 'node',
                    level: base_LogLevel.Warning,
                    remote: true,
                    payload: {
                        schema_version: 2,
                        app_run_id: DESKTOP_MEMORY_RUN_ID,
                        sample_id: sampleId,
                        sampled_at: sampledAt,
                        processes: boundedSuspects.records,
                        processes_omitted: boundedSuspects.omitted,
                        heuristic: 'minute_floor_growth_v1',
                        interpretation: 'requires_investigation',
                        detail_interval_ms: (/* inlined export .MEMORY_DETAIL_INTERVAL_MS */10000),
                        detail_until: this.detailUntil
                    }
                });
                this.emitIncident({
                    trigger: 'rapid_growth',
                    sampledAt,
                    sampleId,
                    triggerDetails: boundedSuspects.records,
                    processes: processResult.processes,
                    surfaces,
                    mainHeap,
                    observations,
                    mainResources,
                    totalFootprint
                });
            }
            const slowLeaks = this.trends.slowLeaks(sampledAt);
            if (slowLeaks.length > 0 && sampledAt >= this.nextSlowLeakReportAt) {
                this.nextSlowLeakReportAt = sampledAt + MEMORY_SLOW_LEAK_COOLDOWN_MS;
                this.detailUntil = Math.max(this.detailUntil, sampledAt + (/* inlined export .MEMORY_DETAIL_DURATION_MS */600000));
                this.emitIncident({
                    trigger: 'slow_leak',
                    sampledAt,
                    sampleId,
                    triggerDetails: slowLeaks.map((entry)=>({
                            ...entry
                        })),
                    processes: processResult.processes,
                    surfaces,
                    mainHeap,
                    observations,
                    mainResources,
                    totalFootprint
                });
            }
            const watermarks = this.trends.evaluateHighWatermarks({
                totalBytes: totalFootprint?.bytes,
                totalMetric: totalFootprint?.metric,
                values
            });
            if (watermarks.length > 0) {
                const severity = watermarks.some((entry)=>entry.severity === 'critical') ? 'critical' : 'warning';
                const escalated = severity === 'critical' && this.lastHighWatermarkSeverity === 'warning';
                if (sampledAt >= this.nextHighWatermarkReportAt || escalated) {
                    this.nextHighWatermarkReportAt = sampledAt + MEMORY_HIGH_WATERMARK_COOLDOWN_MS;
                    this.lastHighWatermarkSeverity = severity;
                    this.detailUntil = Math.max(this.detailUntil, sampledAt + (/* inlined export .MEMORY_DETAIL_DURATION_MS */600000));
                    this.emitIncident({
                        trigger: 'high_watermark',
                        sampledAt,
                        sampleId,
                        triggerDetails: watermarks.map((entry)=>({
                                ...entry
                            })),
                        processes: processResult.processes,
                        surfaces,
                        mainHeap,
                        observations,
                        mainResources,
                        totalFootprint
                    });
                }
            } else {
                this.lastHighWatermarkSeverity = undefined;
            }
            this.windowSampleCount += 1;
            if (sampledAt - this.windowStartedAt >= (/* inlined export .MEMORY_SUMMARY_INTERVAL_MS */600000)) {
                this.summarize(sampledAt, sequence, mainHeap, observations, surfaces, mainResources, totalFootprint);
            }
        } catch  {
        // Sampling is best effort and must not recursively diagnose its own failures.
        } finally{
            this.sampling = false;
            if (this.running) {
                const interval = Date.now() < this.detailUntil ? (/* inlined export .MEMORY_DETAIL_INTERVAL_MS */10000) : (/* inlined export .MEMORY_SAMPLE_INTERVAL_MS */60000);
                this.timer = setTimeout(()=>{
                    this.sample();
                }, Math.max(1, interval - Math.max(0, Date.now() - sampledAt)));
                this.timer.unref();
            }
        }
    }
    getAllWindows() {
        if (typeof external_electron_.BaseWindow?.getAllWindows === 'function') {
            return external_electron_.BaseWindow.getAllWindows();
        }
        if (typeof external_electron_.BrowserWindow?.getAllWindows === 'function') {
            return external_electron_.BrowserWindow.getAllWindows();
        }
        return [];
    }
    mapWindowsByWebContents() {
        const map = new Map();
        try {
            for (const window of this.getAllWindows()){
                try {
                    if (window.isDestroyed()) {
                        continue;
                    }
                    const directContents = window.webContents;
                    if (directContents) {
                        map.set(directContents, window);
                    }
                    const rootView = window.contentView;
                    if (!rootView) {
                        continue;
                    }
                    const stack = [
                        rootView
                    ];
                    while(stack.length > 0){
                        const view = stack.pop();
                        const viewContents = view.webContents;
                        if (viewContents) {
                            map.set(viewContents, window);
                        }
                        if (Array.isArray(view.children)) {
                            for (const child of view.children){
                                if (child) {
                                    stack.push(child);
                                }
                            }
                        }
                    }
                } catch  {
                // Skip windows mid-destruction.
                }
            }
        } catch  {
        // Best effort.
        }
        return map;
    }
    collectSurfaces() {
        const result = new Map();
        const addEntry = (pid, entry)=>{
            if (pid <= 0) {
                return;
            }
            const existing = result.get(pid);
            if (!existing && result.size >= (/* inlined export .MEMORY_MAX_PROCESSES */64)) {
                return;
            }
            const entries = existing ?? [];
            if (entries.length >= (/* inlined export .MEMORY_MAX_SURFACES */16)) {
                return;
            }
            entries.push(entry);
            result.set(pid, entries);
        };
        try {
            const windowByWebContents = this.mapWindowsByWebContents();
            const allContents = external_electron_.webContents.getAllWebContents();
            let trustedOriginUrl;
            for (const contents of allContents){
                try {
                    if (contents.isDestroyed() || !this.shell?.resolveSurface(contents)) {
                        continue;
                    }
                    const url = typeof contents.getURL === 'function' ? contents.getURL() : undefined;
                    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
                        trustedOriginUrl = url;
                        break;
                    }
                } catch  {
                // Best effort.
                }
            }
            for (const contents of allContents){
                try {
                    if (contents.isDestroyed()) {
                        continue;
                    }
                    const pid = contents.getOSProcessId();
                    const rawUrl = typeof contents.getURL === 'function' ? contents.getURL() : undefined;
                    const ownerWindow = windowByWebContents.get(contents) ?? (typeof external_electron_.BrowserWindow?.fromWebContents === 'function' ? external_electron_.BrowserWindow.fromWebContents(contents) : null);
                    const windowFlags = ownerWindow && !ownerWindow.isDestroyed() ? {
                        visible: ownerWindow.isVisible(),
                        focused: ownerWindow.isFocused()
                    } : {};
                    const trustedSurface = this.shell?.resolveSurface(contents);
                    let surfaceName;
                    if (trustedSurface) {
                        const route = sanitizeMemoryRoute(rawUrl);
                        surfaceName = trustedSurface;
                        addEntry(pid, {
                            surface: trustedSurface,
                            web_contents_id: contents.id,
                            ...route ? {
                                route
                            } : {},
                            ...windowFlags
                        });
                    } else {
                        const type = typeof contents.getType === 'function' ? contents.getType() : undefined;
                        const classified = classifyUnresolvedMemorySurface({
                            type,
                            rawUrl,
                            trustedOriginUrl
                        });
                        surfaceName = classified.surface;
                        addEntry(pid, {
                            ...classified,
                            web_contents_id: contents.id,
                            ...windowFlags
                        });
                    }
                    const mainFrame = contents.mainFrame;
                    if (mainFrame && Array.isArray(mainFrame.framesInSubtree)) {
                        const seenOopifPids = new Set();
                        for (const frame of mainFrame.framesInSubtree){
                            if (!frame || frame === mainFrame) {
                                continue;
                            }
                            const framePid = memoryInteger(frame.osProcessId);
                            if (framePid === undefined || framePid <= 0 || framePid === pid || seenOopifPids.has(framePid)) {
                                continue;
                            }
                            seenOopifPids.add(framePid);
                            addEntry(framePid, {
                                surface: 'oopif',
                                web_contents_id: contents.id,
                                parent_surface: surfaceName,
                                origin_class: classifyFrameOrigin(frame.origin, rawUrl)
                            });
                        }
                    }
                } catch  {
                // A WebContents can exit or navigate while the snapshot is collected.
                }
            }
        } catch  {
        // Process metrics remain useful when the Shell has not mounted any surfaces yet.
        }
        return result;
    }
    collectProcesses(surfaces, includeFootprints = true) {
        try {
            const metrics = external_electron_.app.getAppMetrics();
            const seen = new Set();
            const validMetrics = [];
            for (const metric of metrics){
                if (!memoryInteger(metric.pid) || memoryTimestamp(metric.creationTime) === undefined || seen.has(metric.pid)) {
                    continue;
                }
                seen.add(metric.pid);
                if (validMetrics.length < (/* inlined export .MEMORY_MAX_PROCESSES */64)) {
                    validMetrics.push(metric);
                }
            }
            let footprints = {};
            if (includeFootprints && typeof this.desktop?.readProcessFootprints === 'function') {
                try {
                    footprints = this.desktop.readProcessFootprints(validMetrics.map((metric)=>metric.pid));
                } catch  {
                    footprints = {};
                }
            }
            const processes = validMetrics.map((metric)=>{
                const workingSet = memoryKiBToBytes(metric.memory?.workingSetSize);
                const peakWorkingSet = memoryKiBToBytes(metric.memory?.peakWorkingSetSize);
                const footprint = footprints[metric.pid];
                const privateBytes = memoryKiBToBytes(metric.memory?.privateBytes) ?? memoryInteger(footprint?.privateBytes);
                const physFootprintBytes = memoryInteger(footprint?.physFootprintBytes);
                const rssBytes = memoryInteger(footprint?.rssBytes);
                return {
                    pid: metric.pid,
                    creation_time: metric.creationTime,
                    role: memoryProcessRole(metric, this.runtime?.serviceName),
                    source: 'electron_app_metrics',
                    status: workingSet === undefined && physFootprintBytes === undefined && privateBytes === undefined ? 'unavailable' : 'ok',
                    private_bytes_status: privateBytes !== undefined ? 'ok' : process.platform === 'win32' || process.platform === 'linux' ? 'unavailable' : 'unsupported',
                    surfaces: surfaces.get(metric.pid) ?? [],
                    ...physFootprintBytes === undefined ? {} : {
                        phys_footprint_bytes: physFootprintBytes
                    },
                    ...rssBytes === undefined ? {} : {
                        rss_bytes: rssBytes
                    },
                    ...workingSet === undefined ? {} : {
                        working_set_bytes: workingSet
                    },
                    ...peakWorkingSet === undefined ? {} : {
                        peak_working_set_bytes: peakWorkingSet
                    },
                    ...privateBytes === undefined ? {} : {
                        private_bytes: privateBytes
                    }
                };
            });
            return {
                status: 'ok',
                processes,
                total: seen.size
            };
        } catch  {
            return {
                status: 'unavailable',
                processes: [],
                total: 0
            };
        }
    }
    collectMainHeap() {
        try {
            const memory = process.memoryUsage();
            return {
                source: 'node_memory_usage',
                status: 'ok',
                pid: process.pid,
                rss_bytes: memory.rss,
                heap_used_bytes: memory.heapUsed,
                heap_total_bytes: memory.heapTotal,
                external_bytes: memory.external,
                array_buffers_bytes: memory.arrayBuffers
            };
        } catch  {
            return {
                source: 'node_memory_usage',
                status: 'unavailable',
                pid: process.pid
            };
        }
    }
    collectMainResources() {
        let browserWindowCount = 0;
        let hiddenWindowCount = 0;
        let webContentsCount = 0;
        let gpuCompositingStatus;
        try {
            const windows = this.getAllWindows();
            browserWindowCount = windows.length;
            for (const window of windows){
                try {
                    if (!window.isDestroyed() && !window.isVisible()) {
                        hiddenWindowCount += 1;
                    }
                } catch  {
                // Skip windows mid-destruction.
                }
            }
        } catch  {
        // Best effort.
        }
        try {
            webContentsCount = external_electron_.webContents.getAllWebContents().length;
        } catch  {
        // Best effort.
        }
        try {
            if (typeof external_electron_.app.getGPUFeatureStatus === 'function') {
                const status = external_electron_.app.getGPUFeatureStatus();
                if (typeof status?.gpu_compositing === 'string' && status.gpu_compositing.length > 0) {
                    gpuCompositingStatus = status.gpu_compositing;
                }
            }
        } catch  {
        // GPU status may be unavailable before app ready or in unit mocks.
        }
        return {
            browser_window_count: browserWindowCount,
            hidden_window_count: hiddenWindowCount,
            web_contents_count: webContentsCount,
            ...gpuCompositingStatus ? {
                gpu_compositing: gpuCompositingStatus
            } : {}
        };
    }
    resolveTotalFootprint(processes, observations, measuredPhysFootprint, measuredPrivateBytes, measuredWorkingSet) {
        const knownPids = new Set(processes.map((entry)=>entry.pid));
        const nativeHostObservation = observations.find((entry)=>entry.role === 'native_host' && entry.status === 'ok' && (memoryInteger(entry.pid) === undefined || !knownPids.has(memoryInteger(entry.pid))));
        if (measuredPhysFootprint.length > 0) {
            const nativeExtra = memoryInteger(nativeHostObservation?.phys_footprint_bytes) ?? 0;
            return {
                metric: 'phys_footprint_bytes',
                bytes: measuredPhysFootprint.reduce((sum, entry)=>sum + entry.phys_footprint_bytes, 0) + nativeExtra
            };
        }
        if (measuredPrivateBytes.length > 0) {
            const nativeExtra = memoryInteger(nativeHostObservation?.private_bytes) ?? 0;
            return {
                metric: 'private_bytes',
                bytes: measuredPrivateBytes.reduce((sum, entry)=>sum + entry.private_bytes, 0) + nativeExtra
            };
        }
        if (measuredWorkingSet.length > 0) {
            const nativeExtra = memoryInteger(nativeHostObservation?.working_set_bytes) ?? memoryInteger(nativeHostObservation?.rss_bytes) ?? 0;
            return {
                metric: 'working_set_bytes',
                bytes: measuredWorkingSet.reduce((sum, entry)=>sum + entry.working_set_bytes, 0) + nativeExtra
            };
        }
        return undefined;
    }
    async collectAuxiliary(sampleId) {
        if (!this.desktop) {
            return {
                status: 'unsupported',
                observations: []
            };
        }
        if (this.auxiliaryPending) {
            return {
                status: 'busy',
                observations: []
            };
        }
        this.auxiliaryPending = true;
        let timer;
        try {
            const deadline = new Promise((resolve)=>{
                timer = setTimeout(()=>{
                    resolve({
                        status: 'timed_out',
                        observations: []
                    });
                }, (/* inlined export .MEMORY_COLLECTION_TIMEOUT_MS */5000));
                timer.unref();
            });
            return await Promise.race([
                this.readAuxiliary(sampleId),
                deadline
            ]);
        } finally{
            clearTimeout(timer);
        }
    }
    async readAuxiliary(sampleId) {
        try {
            const observations = await this.desktop.collect({
                runId: DESKTOP_MEMORY_RUN_ID,
                sampleId
            });
            return {
                status: 'ok',
                observations
            };
        } catch  {
            return {
                status: 'unavailable',
                observations: []
            };
        } finally{
            // A timed-out operation still owns the flight until it actually settles.
            this.auxiliaryPending = false;
        }
    }
    trendValues(processes, mainHeap, observations, stablePids) {
        const values = new Map();
        const authoritativeFootprintPids = new Set();
        const trackedFootprintPids = new Set();
        const add = (pid, creationTime, role, metric, value)=>{
            const key = `${pid}:${creationTime}:${metric}`;
            if (!values.has(key) && values.size < (/* inlined export .MEMORY_MAX_AGGREGATES */128)) {
                values.set(key, {
                    pid,
                    creationTime,
                    role,
                    metric,
                    value
                });
            }
        };
        for (const entry of processes){
            const metric = entry.phys_footprint_bytes !== undefined ? 'phys_footprint_bytes' : entry.private_bytes !== undefined ? 'private_bytes' : 'working_set_bytes';
            const value = entry[metric];
            if (value !== undefined) {
                const pidKey = `${entry.pid}:${entry.creation_time}`;
                trackedFootprintPids.add(pidKey);
                if (metric === 'phys_footprint_bytes' || metric === 'private_bytes') {
                    authoritativeFootprintPids.add(pidKey);
                }
                add(entry.pid, entry.creation_time, entry.role, metric, value);
            }
        }
        for (const observation of [
            {
                ...mainHeap,
                role: 'main'
            },
            ...observations
        ]){
            const pid = memoryInteger(observation.pid);
            const process1 = processes.find((entry)=>entry.pid === pid);
            const observedCreationTime = memoryTimestamp(observation.creation_time);
            if (process1 && !stablePids.has(process1.pid)) {
                continue;
            }
            if (process1 && observation.source !== 'utility_process' && observedCreationTime !== undefined && // Electron APIs may round the same OS creation timestamp to integer milliseconds.
            Math.abs(observedCreationTime - process1.creation_time) > 1) {
                continue;
            }
            const creationTime = process1?.creation_time ?? observedCreationTime;
            if (!pid || creationTime === undefined || observation.status !== 'ok') {
                continue;
            }
            const role = process1?.role ?? observation.role;
            const pidKey = `${pid}:${creationTime}`;
            const hasPhysFootprint = values.has(`${pidKey}:phys_footprint_bytes`) || memoryInteger(observation.phys_footprint_bytes) !== undefined;
            const hasPrivateBytes = values.has(`${pidKey}:private_bytes`) || memoryInteger(observation.private_bytes) !== undefined;
            if (hasPhysFootprint || hasPrivateBytes) {
                authoritativeFootprintPids.add(pidKey);
            }
            for (const metric of [
                'phys_footprint_bytes',
                'heap_used_bytes',
                'total_physical_bytes',
                'blink_allocated_bytes',
                'resource_images_bytes',
                'external_bytes',
                'private_bytes',
                'rss_bytes',
                'working_set_bytes'
            ]){
                if (metric === 'private_bytes' && hasPhysFootprint) {
                    continue;
                }
                if ((metric === 'rss_bytes' || metric === 'working_set_bytes') && authoritativeFootprintPids.has(pidKey)) {
                    continue;
                }
                if (metric === 'rss_bytes' && trackedFootprintPids.has(pidKey)) {
                    continue;
                }
                const value = memoryInteger(observation[metric]);
                if (value !== undefined) {
                    add(pid, creationTime, role, metric, value);
                }
            }
        }
        return [
            ...values.values()
        ];
    }
    aggregate(values, sampledAt) {
        for (const { pid, creationTime, role, metric, value } of values){
            const key = `${pid}:${creationTime}:${metric}`;
            const previous = this.aggregates.get(key);
            if (!previous) {
                if (this.aggregates.size >= (/* inlined export .MEMORY_MAX_AGGREGATES */128)) {
                    continue;
                }
                this.aggregates.set(key, {
                    pid,
                    creationTime,
                    role,
                    metric,
                    firstAt: sampledAt,
                    lastAt: sampledAt,
                    first: value,
                    last: value,
                    min: value,
                    max: value,
                    count: 1,
                    increases: 0
                });
                continue;
            }
            previous.increases += value > previous.last ? 1 : 0;
            previous.count += 1;
            previous.lastAt = sampledAt;
            previous.last = value;
            previous.min = Math.min(previous.min, value);
            previous.max = Math.max(previous.max, value);
        }
    }
    flattenSurfaces(surfaces) {
        const records = [];
        for (const [pid, entries] of surfaces){
            for (const entry of entries){
                records.push({
                    pid,
                    ...entry
                });
            }
        }
        return records;
    }
    collectActiveWebCounters(sampledAt) {
        const active = [];
        for (const [key, snapshot] of this.latestWebCounters){
            if (sampledAt - snapshot.observedAt > (/* inlined export .MEMORY_WEB_COUNTER_TTL_MS */900000)) {
                this.latestWebCounters.delete(key);
                continue;
            }
            active.push(snapshot.data);
        }
        return active;
    }
    collectTopEvents() {
        return [
            ...this.eventCounts10m.entries()
        ].sort((left, right)=>right[1] - left[1]).slice(0, (/* inlined export .MEMORY_TOP_EVENTS_LIMIT */10)).map(([id, count])=>({
                id,
                count
            }));
    }
    emitIncident(params) {
        const sortedProcesses = [
            ...params.processes
        ].sort((left, right)=>{
            const leftBytes = left.phys_footprint_bytes ?? left.private_bytes ?? left.working_set_bytes ?? 0;
            const rightBytes = right.phys_footprint_bytes ?? right.private_bytes ?? right.working_set_bytes ?? 0;
            return rightBytes - leftBytes;
        });
        const boundedProcesses = boundedMemoryRecords(sortedProcesses.map((entry)=>({
                pid: entry.pid,
                creation_time: entry.creation_time,
                role: entry.role,
                ...entry.phys_footprint_bytes === undefined ? {} : {
                    phys_footprint_bytes: entry.phys_footprint_bytes
                },
                ...entry.private_bytes === undefined ? {} : {
                    private_bytes: entry.private_bytes
                },
                ...entry.working_set_bytes === undefined ? {} : {
                    working_set_bytes: entry.working_set_bytes
                }
            })));
        const boundedTriggers = boundedMemoryRecords(params.triggerDetails);
        const boundedSurfaces = boundedMemoryRecords(this.flattenSurfaces(params.surfaces));
        const boundedWebCounters = boundedMemoryRecords(this.collectActiveWebCounters(params.sampledAt));
        const boundedObservations = boundedMemoryRecords(params.observations);
        this.recorder.record({
            id: 'desktop_memory_incident',
            layer: 'node',
            level: base_LogLevel.Warning,
            remote: true,
            payload: {
                schema_version: 2,
                app_run_id: DESKTOP_MEMORY_RUN_ID,
                sample_id: params.sampleId,
                sampled_at: params.sampledAt,
                trigger: params.trigger,
                triggers: boundedTriggers.records,
                triggers_omitted: boundedTriggers.omitted,
                ...params.totalFootprint ? {
                    total_footprint_bytes: params.totalFootprint.bytes,
                    total_footprint_metric: params.totalFootprint.metric
                } : {},
                processes: boundedProcesses.records,
                processes_omitted: boundedProcesses.omitted,
                surfaces: boundedSurfaces.records,
                surfaces_omitted: boundedSurfaces.omitted,
                web_counters: boundedWebCounters.records,
                web_counters_omitted: boundedWebCounters.omitted,
                main_heap: params.mainHeap,
                main_resources: {
                    ...params.mainResources
                },
                observations: boundedObservations.records,
                observations_omitted: boundedObservations.omitted,
                top_events_10m: this.collectTopEvents(),
                detail_interval_ms: (/* inlined export .MEMORY_DETAIL_INTERVAL_MS */10000),
                detail_until: this.detailUntil
            }
        });
    }
    summarize(sampledAt, sequence, mainHeap, observations, surfaces, mainResources, totalFootprint) {
        const aggregates = [
            ...this.aggregates.values()
        ];
        const boundedProcesses = boundedMemoryRecords(aggregates.sort((left, right)=>{
            const roleDiff = ROLE_PRIORITY[left.role] - ROLE_PRIORITY[right.role];
            return roleDiff !== 0 ? roleDiff : right.max - left.max;
        }).map(memoryAggregatePayload));
        const boundedObservations = boundedMemoryRecords(observations);
        const boundedSurfaces = boundedMemoryRecords(this.flattenSurfaces(surfaces));
        const boundedWebCounters = boundedMemoryRecords(this.collectActiveWebCounters(sampledAt));
        const payload = {
            schema_version: 2,
            app_run_id: DESKTOP_MEMORY_RUN_ID,
            sample_seq: sequence,
            window_started_at: this.windowStartedAt,
            window_ended_at: sampledAt,
            sample_count: this.windowSampleCount,
            ...totalFootprint ? {
                total_footprint_bytes: totalFootprint.bytes,
                total_footprint_metric: totalFootprint.metric
            } : {},
            processes: boundedProcesses.records,
            process_metrics_omitted: boundedProcesses.omitted,
            surfaces: boundedSurfaces.records,
            surfaces_omitted: boundedSurfaces.omitted,
            web_counters: boundedWebCounters.records,
            web_counters_omitted: boundedWebCounters.omitted,
            main_heap: mainHeap,
            main_resources: {
                ...mainResources
            },
            observations: boundedObservations.records,
            observations_omitted: boundedObservations.omitted,
            top_events_10m: this.collectTopEvents(),
            detail_sampling_active: sampledAt < this.detailUntil
        };
        this.recorder.record({
            id: 'desktop_memory_summary',
            layer: 'node',
            level: base_LogLevel.Info,
            remote: true,
            payload
        });
        this.aggregates.clear();
        this.eventCounts10m.clear();
        this.windowStartedAt = sampledAt;
        this.windowSampleCount = 0;
    }
    constructor(){
        this.generation = 0;
        this.running = false;
        this.sampling = false;
        this.auxiliaryPending = false;
        this.sequence = 0;
        this.windowStartedAt = 0;
        this.windowSampleCount = 0;
        this.nextGrowthReportAt = 0;
        this.nextSlowLeakReportAt = 0;
        this.nextHighWatermarkReportAt = 0;
        this.detailUntil = 0;
        this.trends = new MemoryTrends();
        this.aggregates = new Map();
        this.latestWebCounters = new Map();
        this.eventCounts10m = new Map();
    }
}
__decorate([
    inject(RuntimeDiagnosticRecorder),
    __metadata("design:type", typeof RuntimeDiagnosticRecorder === "undefined" ? Object : RuntimeDiagnosticRecorder)
], MemoryDiagnostics.prototype, "recorder", void 0);
__decorate([
    inject(CLIENT_NODE_SHELL),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeShellFacade === "undefined" ? Object : ClientNodeShellFacade)
], MemoryDiagnostics.prototype, "shell", void 0);
__decorate([
    inject(CLIENT_NODE_MEMORY_DIAGNOSTICS),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeMemoryDiagnostics === "undefined" ? Object : ClientNodeMemoryDiagnostics)
], MemoryDiagnostics.prototype, "desktop", void 0);
__decorate([
    inject(CLIENT_NODE_RUNTIME_WATCHER),
    optional_optional(),
    __metadata("design:type", typeof ClientNodeRuntimeWatcher === "undefined" ? Object : ClientNodeRuntimeWatcher)
], MemoryDiagnostics.prototype, "runtime", void 0);
MemoryDiagnostics = __decorate([
    injectable()
], MemoryDiagnostics);

;

export { ROLE_PRIORITY, MemoryDiagnostics };
