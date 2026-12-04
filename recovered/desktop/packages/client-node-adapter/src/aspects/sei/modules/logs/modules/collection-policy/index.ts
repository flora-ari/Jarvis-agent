
const LOCAL_LOG_COLLECTION_AGE_MS = 12 * 60 * 60 * 1000;
const LOCAL_LOG_COLLECTION_BYTES = 50000000;
const FEEDBACK_LOG_COLLECTION_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const FEEDBACK_LOG_COLLECTION_BYTES = LOCAL_LOG_COLLECTION_BYTES;
const localLogSelection = (startTime, reason, now = Date.now())=>({
        start: Math.max(0, now - (reason === 'feedback' ? FEEDBACK_LOG_COLLECTION_AGE_MS : LOCAL_LOG_COLLECTION_AGE_MS), startTime ?? 0),
        end: now + 1,
        limit: (reason === 'feedback' ? FEEDBACK_LOG_COLLECTION_BYTES : LOCAL_LOG_COLLECTION_BYTES) / 1000
    });

;

export { LOCAL_LOG_COLLECTION_AGE_MS, LOCAL_LOG_COLLECTION_BYTES, FEEDBACK_LOG_COLLECTION_AGE_MS, FEEDBACK_LOG_COLLECTION_BYTES, localLogSelection };
