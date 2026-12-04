
/** Forward the first abort and release source listeners on abort or disposal. */ const combineAbortSignals = (signals)=>{
    const controller = new AbortController();
    const listeners = new Map();
    const dispose = ()=>{
        for (const [signal, abort] of listeners){
            signal.removeEventListener('abort', abort);
        }
        listeners.clear();
    };
    const aborted = signals.find((signal)=>signal.aborted);
    if (aborted) {
        controller.abort(aborted.reason);
        return {
            signal: controller.signal,
            dispose
        };
    }
    for (const signal of new Set(signals)){
        const abort = ()=>{
            if (!signal.aborted) {
                return;
            }
            dispose();
            controller.abort(signal.reason);
        };
        listeners.set(signal, abort);
        signal.addEventListener('abort', abort);
    }
    return {
        signal: controller.signal,
        dispose
    };
};

;

export { combineAbortSignals };
