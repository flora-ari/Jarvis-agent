
/** Application-owned log storage budgets; transport selection may be smaller. */ const FORMAL_LOG_MAX_BYTES = 350 * 1024 * 1024;
const TEMPORARY_LOG_MAX_BYTES = 50 * 1024 * 1024;
const consts_TEMPORARY_LOG_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
/** Failed cleanup must not turn every appended record into another full scan. */ const LOG_RETENTION_RETRY_DELAY_MS = 30000;

;

export { FORMAL_LOG_MAX_BYTES, TEMPORARY_LOG_MAX_BYTES, consts_TEMPORARY_LOG_MAX_AGE_MS, LOG_RETENTION_RETRY_DELAY_MS };
