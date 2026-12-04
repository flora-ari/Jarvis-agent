
class CrashUploadFailure extends Error {
    constructor(operation, reason, options = {}){
        super('The crash diagnostic upload failed.', {
            cause: options.cause
        }), this.operation = operation, this.reason = reason;
        this.name = 'CrashUploadFailure';
        this.httpStatus = options.httpStatus;
    }
}

;

export { CrashUploadFailure };
