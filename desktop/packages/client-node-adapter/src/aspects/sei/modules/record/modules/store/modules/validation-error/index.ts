
class RecordStoreValidationError extends Error {
    constructor(code, message, options){
        super(message, options), this.code = code, this.terminal = true;
        this.name = 'RecordStoreValidationError';
    }
}

;

export { RecordStoreValidationError };
