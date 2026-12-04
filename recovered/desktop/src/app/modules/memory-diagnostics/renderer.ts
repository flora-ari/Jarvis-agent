import { MEMORY_SAMPLE_RESPONSE_CHANNEL } from '../../../modules/memory-diagnostics/protocol';
import { isMemorySampleResponse } from '../../../modules/memory-diagnostics/protocol';
import { MEMORY_SAMPLE_REQUEST_CHANNEL } from '../../../modules/memory-diagnostics/protocol';
import * as external_node_crypto_ from 'node:crypto';




const sampleRendererMemory = (contents, correlation)=>{
    const base = {
        role: 'renderer',
        source: 'renderer_process',
        webContentsId: contents.id
    };
    let pid;
    let receiver;
    try {
        pid = contents.getOSProcessId();
        receiver = contents.ipc;
        if (contents.isDestroyed() || pid <= 0) {
            return Promise.resolve({
                ...base,
                sampledAt: Date.now(),
                status: 'unavailable'
            });
        }
    } catch  {
        return Promise.resolve({
            ...base,
            sampledAt: Date.now(),
            status: 'unavailable'
        });
    }
    const request = {
        ...correlation,
        requestId: (0,external_node_crypto_.randomUUID)()
    };
    return new Promise((resolve)=>{
        let settled = false;
        const finish = (observation)=>{
            if (settled) {
                return;
            }
            settled = true;
            clearTimeout(timer);
            receiver.removeListener(MEMORY_SAMPLE_RESPONSE_CHANNEL, onResponse);
            contents.removeListener('destroyed', onUnavailable);
            contents.removeListener('render-process-gone', onUnavailable);
            resolve(observation);
        };
        const onUnavailable = ()=>{
            finish({
                ...base,
                pid,
                sampledAt: Date.now(),
                status: 'unavailable'
            });
        };
        const onResponse = (event, value)=>{
            try {
                if (event.sender !== contents || contents.isDestroyed() || event.senderFrame !== contents.mainFrame || contents.getOSProcessId() !== pid || !isMemorySampleResponse(value) || value.pid !== pid || value.requestId !== request.requestId || value.runId !== request.runId || value.sampleId !== request.sampleId) {
                    return;
                }
                finish({
                    ...base,
                    pid,
                    sampledAt: value.sampledAt,
                    status: value.status,
                    ...value.metrics ? {
                        metrics: value.metrics
                    } : {},
                    ...value.creationTime === undefined ? {} : {
                        creationTime: value.creationTime
                    }
                });
            } catch  {
                onUnavailable();
            }
        };
        // A document without our private preload also times out. Do not infer
        // preload capability from its URL or grant new privileges to auxiliary pages.
        const timer = setTimeout(()=>{
            finish({
                ...base,
                pid,
                sampledAt: Date.now(),
                status: 'timed_out'
            });
        }, (/* inlined export .MEMORY_SAMPLE_TIMEOUT_MS */2000));
        timer.unref();
        receiver.on(MEMORY_SAMPLE_RESPONSE_CHANNEL, onResponse);
        contents.once('destroyed', onUnavailable);
        contents.once('render-process-gone', onUnavailable);
        try {
            contents.send(MEMORY_SAMPLE_REQUEST_CHANNEL, request);
        } catch  {
            onUnavailable();
        }
    });
};

;

export { sampleRendererMemory };
