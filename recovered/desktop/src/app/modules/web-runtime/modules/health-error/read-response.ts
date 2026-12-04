import { parseDesktopWebRuntimeHealthErrorHeader } from './utils';




/** Read only the bounded private diagnostic DTO, never a failed Next response body. */ const readDesktopWebRuntimeHealthDiagnostic = async (response, signal)=>{
    signal.throwIfAborted();
    if (!response.body) {
        return undefined;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    let completed = false;
    let abort = ()=>{};
    const aborted = new Promise((_resolve, reject)=>{
        abort = ()=>reject(signal.reason);
    });
    const cancel = async ()=>{
        try {
            await reader.cancel();
        } catch  {
        // A disconnected child must not replace the original launch failure.
        }
        try {
            reader.releaseLock();
        } catch  {
        // An in-flight source read may already have released the stream.
        }
    };
    signal.addEventListener('abort', abort, {
        once: true
    });
    try {
        signal.throwIfAborted();
        for(;;){
            const chunk = await Promise.race([
                reader.read(),
                aborted
            ]);
            if (chunk.done) {
                completed = true;
                break;
            }
            length += chunk.value.byteLength;
            if (length > (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER_LIMIT */4096)) {
                throw new Error('The private startup diagnostic exceeds its byte limit.');
            }
            if (chunk.value.byteLength > 0) {
                chunks.push(chunk.value);
            }
        }
        const bytes = new Uint8Array(length);
        let offset = 0;
        for (const chunk of chunks){
            bytes.set(chunk, offset);
            offset += chunk.byteLength;
        }
        return parseDesktopWebRuntimeHealthErrorHeader(new TextDecoder('utf-8', {
            fatal: true
        }).decode(bytes));
    } finally{
        signal.removeEventListener('abort', abort);
        if (completed) {
            reader.releaseLock();
        } else {
            cancel();
        }
    }
};

;

export { readDesktopWebRuntimeHealthDiagnostic };
