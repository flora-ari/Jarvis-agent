import { protocol_memoryKiBToBytes as memoryKiBToBytes } from '../modules/memory-diagnostics/protocol';
import { isMemoryBytes } from '../modules/memory-diagnostics/protocol';
import { MEMORY_SAMPLE_REQUEST_CHANNEL } from '../modules/memory-diagnostics/protocol';
import { isMemorySampleRequest } from '../modules/memory-diagnostics/protocol';
import { MEMORY_SAMPLE_RESPONSE_CHANNEL } from '../modules/memory-diagnostics/protocol';
import * as external_electron_namespaceObject from 'electron';
import * as __wp_404 from 'reflect-metadata';




const readRendererMemory = (request)=>{
    const metrics = {};
    let available = false;
    let creationTime;
    const includeKiB = (key, value)=>{
        const bytes = memoryKiBToBytes(value);
        if (bytes !== undefined) {
            metrics[key] = bytes;
        }
    };
    const includeBytes = (key, value)=>{
        if (isMemoryBytes(value)) {
            metrics[key] = value;
        }
    };
    try {
        if (typeof process.getHeapStatistics === 'function') {
            available = true;
            const heap = process.getHeapStatistics();
            includeKiB('heapUsedBytes', heap.usedHeapSize);
            includeKiB('heapTotalBytes', heap.totalHeapSize);
            includeKiB('totalPhysicalBytes', heap.totalPhysicalSize);
            includeKiB('mallocedBytes', heap.mallocedMemory);
        }
    } catch  {
    // A failed diagnostic source cannot interrupt the renderer.
    }
    try {
        if (typeof process.getBlinkMemoryInfo === 'function') {
            available = true;
            const blink = process.getBlinkMemoryInfo();
            includeKiB('blinkAllocatedBytes', blink.allocated);
            includeKiB('blinkTotalBytes', blink.total);
        }
    } catch  {
    // Retain independently available V8 observations.
    }
    try {
        if (typeof external_electron_namespaceObject.webFrame?.getResourceUsage === 'function') {
            available = true;
            const resources = external_electron_namespaceObject.webFrame.getResourceUsage();
            // Electron webFrame.getResourceUsage() reports sizes directly in bytes, not KiB.
            includeBytes('resourceImagesBytes', resources.images?.size);
            includeBytes('resourceImagesLiveBytes', resources.images?.liveSize);
            includeBytes('resourceScriptsBytes', resources.scripts?.size);
            includeBytes('resourceCssBytes', resources.cssStyleSheets?.size);
            includeBytes('resourceFontsBytes', resources.fonts?.size);
        }
    } catch  {
    // Retain independently available V8 and Blink observations.
    }
    try {
        const value = process.getCreationTime?.();
        if (isMemoryBytes(value)) {
            creationTime = value;
        }
    } catch  {
    // Creation time is optional; Main also identifies the OS process.
    }
    const hasMetrics = Object.keys(metrics).length > 0;
    return {
        ...request,
        pid: process.pid,
        sampledAt: Date.now(),
        status: hasMetrics ? 'ok' : available ? 'unavailable' : 'unsupported',
        ...creationTime === undefined ? {} : {
            creationTime
        },
        ...hasMetrics ? {
            metrics
        } : {}
    };
};
// This stays entirely in the sandbox's isolated world. No native API or IPC object
// is exposed through contextBridge, window, or a product Web event.
if (process.type === 'renderer' && process.isMainFrame !== false) {
    external_electron_namespaceObject.ipcRenderer.on(MEMORY_SAMPLE_REQUEST_CHANNEL, (_event, request)=>{
        if (!isMemorySampleRequest(request)) {
            return;
        }
        try {
            external_electron_namespaceObject.ipcRenderer.send(MEMORY_SAMPLE_RESPONSE_CHANNEL, readRendererMemory(request));
        } catch  {
        // Main reports a bounded timeout if the realm navigated or was destroyed.
        }
    });
}

// EXTERNAL MODULE: ../../node_modules/.pnpm/reflect-metadata@0.2.2/node_modules/reflect-metadata/Reflect.js
var reflect_metadata_Reflect = __wp_404;
;

export { readRendererMemory, reflect_metadata_Reflect };
