import * as external_node_crypto_ from 'node:crypto';



/** One unresolved recording failure, independent of its transient Error or state projections. */ class RecordFailureEpisodes {
    reset(sessionId) {
        this.recordings.delete(sessionId);
    }
    resolve(error, startTime, sessionId) {
        const errors = [];
        let current = error;
        while(typeof current === 'object' && current !== null && errors.length < 4 && !errors.includes(current)){
            errors.push(current);
            current = Object.getOwnPropertyDescriptor(current, 'cause')?.value;
        }
        let episode = sessionId ? this.recordings.get(sessionId) : undefined;
        if (!sessionId) {
            // A failed start can have several waiters before there is a durable recording job.
            // Reusing an Error in a later start batch must still produce a fresh upload.
            for (const cause of errors){
                const previous = this.operations.get(cause);
                if (previous?.startTime === startTime) {
                    episode = previous;
                    break;
                }
            }
        }
        episode ??= {
            id: (0,external_node_crypto_.randomUUID)(),
            startTime,
            state: 'ready',
            fileWriteAttempts: 0
        };
        if (sessionId) {
            this.recordings.set(sessionId, episode);
        }
        for (const cause of errors){
            this.operations.set(cause, episode);
        }
        return episode;
    }
    constructor(){
        this.recordings = new Map();
        this.operations = new WeakMap();
    }
}

;

export { RecordFailureEpisodes };
