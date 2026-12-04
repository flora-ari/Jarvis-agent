
const describeStartupError = (error)=>{
    if (error instanceof Error && error.message.trim()) {
        return error.message;
    }
    if (typeof error === 'string' && error.trim()) {
        return error;
    }
    return 'Unknown startup error';
};

;

export { describeStartupError };
