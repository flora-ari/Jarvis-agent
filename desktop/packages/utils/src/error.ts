
/** An Error with typed context, kept separate from standard error fields and cause. */ class ContextedError extends Error {
    constructor(message, context, options){
        super(message, options), this.context = context;
        this.name = 'ContextedError';
    }
}

;

export { ContextedError };
