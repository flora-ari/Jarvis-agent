import { DESKTOP_WEB_RUNTIME_STARTUP_PHASES } from '../../consts';
import * as external_node_util_ from 'node:util';




const STARTUP_DIAGNOSTIC_TIMEOUT_MS = 200;
const startup_sample_readData = (value)=>{
    if (!value || typeof value !== 'object' || Array.isArray(value) || external_node_util_.types.isProxy(value)) {
        return undefined;
    }
    const descriptors = Object.getOwnPropertyDescriptors(value);
    if (Object.values(descriptors).some((descriptor)=>!('value' in descriptor))) {
        return undefined;
    }
    return descriptors;
};
const parseDesktopWebRuntimeStartupDiagnostic = (value)=>{
    try {
        const descriptors = startup_sample_readData(value);
        const keys = new Set([
            'childPhase',
            'childErrorObserved',
            'uptimeMs',
            'rssMb',
            'heapUsedMb'
        ]);
        if (!descriptors || Object.keys(descriptors).some((key)=>!keys.has(key)) || typeof descriptors.childErrorObserved?.value !== 'boolean') {
            return undefined;
        }
        const phase = descriptors.childPhase?.value;
        const uptime = descriptors.uptimeMs?.value;
        const rss = descriptors.rssMb?.value;
        const heap = descriptors.heapUsedMb?.value;
        const bounded = (number, maximum)=>typeof number === 'number' && Number.isInteger(number) && number >= 0 && number <= maximum;
        if (phase !== undefined && (typeof phase !== 'string' || !DESKTOP_WEB_RUNTIME_STARTUP_PHASES.includes(phase)) || !bounded(uptime, 60000) || rss !== undefined && !bounded(rss, 1048576) || heap !== undefined && !bounded(heap, 1048576)) {
            return undefined;
        }
        return {
            childErrorObserved: descriptors.childErrorObserved.value,
            uptimeMs: uptime,
            ...phase === undefined ? {} : {
                childPhase: phase
            },
            ...rss === undefined ? {} : {
                rssMb: rss
            },
            ...heap === undefined ? {} : {
                heapUsedMb: heap
            }
        };
    } catch  {
        return undefined;
    }
};
const sampleWebRuntimeStartup = (child, nonce)=>new Promise((resolve)=>{
        let settled = false;
        const finish = (result)=>{
            if (settled) {
                return;
            }
            settled = true;
            clearTimeout(timer);
            child.removeListener('message', onMessage);
            child.removeListener('exit', onExit);
            resolve(result);
        };
        const onExit = ()=>finish({
                outcome: 'failed'
            });
        const onMessage = (value)=>{
            try {
                const descriptors = startup_sample_readData(value);
                if (!descriptors || Object.keys(descriptors).length !== 3 || descriptors.type?.value !== 'startup-diagnostic-result' || descriptors.nonce?.value !== nonce) {
                    return;
                }
                const diagnostic = parseDesktopWebRuntimeStartupDiagnostic(descriptors.diagnostic?.value);
                if (diagnostic) {
                    finish({
                        outcome: 'collected',
                        diagnostic
                    });
                }
            } catch  {
            // A malformed optional reply must not replace the original listening timeout.
            }
        };
        const timer = setTimeout(()=>finish({
                outcome: 'timed_out'
            }), STARTUP_DIAGNOSTIC_TIMEOUT_MS);
        timer.unref();
        child.on('message', onMessage);
        child.once('exit', onExit);
        try {
            child.postMessage({
                type: 'startup-diagnostic-request',
                nonce
            });
        } catch  {
            onExit();
        }
    });

;

export { STARTUP_DIAGNOSTIC_TIMEOUT_MS, startup_sample_readData, parseDesktopWebRuntimeStartupDiagnostic, sampleWebRuntimeStartup };
