
/** Internal result carrier; public consumers receive a fixed InterfaceError instead. */ class CrashUploadDeferred extends Error {
    constructor(diagnostic){
        super('The crash archive is not yet uploaded.'), this.diagnostic = diagnostic;
    }
}
class CrashQueueFailure extends Error {
    constructor(operation, reason, cause){
        super('Crash archive preparation failed.', {
            cause
        }), this.operation = operation, this.reason = reason;
    }
}

;

export { CrashUploadDeferred, CrashQueueFailure };
