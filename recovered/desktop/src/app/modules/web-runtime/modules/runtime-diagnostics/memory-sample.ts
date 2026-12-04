import { isMemorySampleResponse } from '../../../../../modules/memory-diagnostics/protocol';
import * as external_node_crypto_ from 'node:crypto';




const sampleWebRuntimeMemory = (child, nonce, correlation)=>{
    const pid = child.pid;
    const base = {
        pid,
        role: 'web_runtime',
        source: 'utility_process'
    };
    if (!pid) {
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
            child.removeListener('message', onMessage);
            child.removeListener('exit', onExit);
            resolve(observation);
        };
        const onExit = ()=>{
            finish({
                ...base,
                sampledAt: Date.now(),
                status: 'unavailable'
            });
        };
        const onMessage = (value)=>{
            if (typeof value !== 'object' || value === null || Array.isArray(value) || Object.keys(value).length !== 3 || !('type' in value) || value.type !== 'memory-sample-result' || !('nonce' in value) || value.nonce !== nonce || !('response' in value) || !isMemorySampleResponse(value.response)) {
                return;
            }
            const response = value.response;
            if (response.pid !== pid || child.pid !== pid || response.requestId !== request.requestId || response.runId !== request.runId || response.sampleId !== request.sampleId) {
                return;
            }
            finish({
                ...base,
                sampledAt: response.sampledAt,
                status: response.status,
                ...response.metrics ? {
                    metrics: response.metrics
                } : {},
                ...response.creationTime === undefined ? {} : {
                    creationTime: response.creationTime
                }
            });
        };
        const timer = setTimeout(()=>{
            finish({
                ...base,
                sampledAt: Date.now(),
                status: 'timed_out'
            });
        }, (/* inlined export .MEMORY_SAMPLE_TIMEOUT_MS */2000));
        timer.unref();
        child.on('message', onMessage);
        child.once('exit', onExit);
        try {
            child.postMessage({
                type: 'memory-sample',
                nonce,
                request
            });
        } catch  {
            onExit();
        }
    });
};

;

export { sampleWebRuntimeMemory };
