
/** Private launch-report context; the original upload error remains its cause. */ class FileLogUploadFailure extends Error {
    constructor(operation, cause){
        super('The launch diagnostic upload failed.', {
            cause
        }), this.operation = operation;
    }
}

;

export { FileLogUploadFailure };
