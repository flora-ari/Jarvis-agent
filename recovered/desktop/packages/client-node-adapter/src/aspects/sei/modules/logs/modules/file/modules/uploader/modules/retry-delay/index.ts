import { __decorate } from 'tslib';
import { injectable } from 'inversify';





class FileLogUploadRetryDelay {
    async wait(retryNumber) {
        const exponent = Math.max(0, retryNumber - 1);
        const delayMs = Math.min((/* inlined export .FILE_LOG_UPLOAD_RETRY_INITIAL_DELAY_MS */250) * 2 ** exponent, (/* inlined export .FILE_LOG_UPLOAD_RETRY_MAX_DELAY_MS */2000));
        await new Promise((resolve)=>{
            setTimeout(resolve, delayMs);
        });
    }
}
FileLogUploadRetryDelay = __decorate([
    injectable()
], FileLogUploadRetryDelay);

;

export { FileLogUploadRetryDelay };
