import * as external_node_events_ from 'node:events';



const outputs = new WeakMap();
const wrappedCallbacks = new WeakSet();
const outputState = (stream)=>{
    const current = outputs.get(stream);
    if (current) {
        return current;
    }
    const created = {
        observers: new Set()
    };
    outputs.set(stream, created);
    return created;
};
const consoleOutputErrorCode = (error)=>{
    try {
        const code = Object.getOwnPropertyDescriptor(error, 'code')?.value;
        return code === 'EPIPE' || code === 'ENOSPC' ? code : undefined;
    } catch  {
        return undefined;
    }
};
const observeConsoleOutputFailure = (stream, observer)=>{
    const state = outputState(stream);
    state.observers.add(observer);
    return ()=>{
        state.observers.delete(observer);
    };
};
const notifyFailure = (state, code, error)=>{
    const failures = state.failures ??= new Map();
    if (failures.has(code)) {
        return;
    }
    failures.set(code, error);
    for (const observer of state.observers){
        try {
            observer(code);
        } catch  {
        // Failure diagnostics cannot affect the console call.
        }
    }
};
const keepErrorListenerUntilCallbackReturns = (stream, callback)=>{
    if (stream.listenerCount('error') > 0) {
        callback();
        return;
    }
    const marker = ()=>{};
    const removeMarker = ()=>{
        stream.removeListener('error', marker);
    };
    // Node Console would add a once listener for the synthetic callback error.
    // There is no write event to remove it. The marker handles no actual errors.
    stream.on(external_node_events_.errorMonitor, removeMarker);
    stream.on('error', marker);
    try {
        callback();
    } finally{
        removeMarker();
        stream.removeListener(external_node_events_.errorMonitor, removeMarker);
    }
};
/**
 * Contains callback-based broken-pipe and out-of-space errors inside a console operation,
 * including output produced by custom inspect. The callback still receives its error.
 */ class ConsoleWriteGuard {
    run(operation) {
        this.depth += 1;
        try {
            return operation();
        } finally{
            this.depth -= 1;
        }
    }
    write(stream, originalWrite, args) {
        const callback = args[1];
        if (this.depth > 0 && args.length === 2 && typeof args[0] === 'string' && typeof callback === 'function' && !wrappedCallbacks.has(callback)) {
            // A file-backed stream can write again once disk space is available.
            const failure = outputs.get(stream)?.failures?.get('EPIPE');
            if (failure) {
                queueMicrotask(()=>{
                    keepErrorListenerUntilCallbackReturns(stream, ()=>{
                        Reflect.apply(callback, undefined, [
                            failure
                        ]);
                    });
                });
                return true;
            }
        }
        return Reflect.apply(originalWrite, stream, this.argumentsFor(stream, args));
    }
    argumentsFor(stream, args) {
        const callback = args.at(-1);
        if (this.depth === 0 || typeof callback !== 'function' || wrappedCallbacks.has(callback)) {
            return args;
        }
        // Keep the caller's callback and its exceptions. Only the matching stream
        // event gets a bounded listener after that callback has observed the error.
        const guard = this;
        const guardedCallback = function(...callbackArgs) {
            const result = Reflect.apply(callback, this, callbackArgs);
            const error = callbackArgs[0];
            if (typeof error === 'object' && error !== null) {
                const code = consoleOutputErrorCode(error);
                if (code) {
                    const state = outputState(stream);
                    guard.expectError(stream, state, error);
                    notifyFailure(state, code, error);
                }
            }
            return result;
        };
        wrappedCallbacks.add(guardedCallback);
        return [
            ...args.slice(0, -1),
            guardedCallback
        ];
    }
    expectError(stream, state, error) {
        const pending = state.pending;
        if (pending) {
            pending.set(error, (pending.get(error) ?? 0) + 1);
            return;
        }
        const expected = new WeakMap([
            [
                error,
                1
            ]
        ]);
        const handleError = ()=>{};
        const observeError = (observed)=>{
            const count = typeof observed === 'object' && observed !== null ? expected.get(observed) : undefined;
            if (typeof observed !== 'object' || observed === null || count === undefined) {
                // Node chooses ordinary listeners after errorMonitor. Remove our listener
                // before unrelated errors so external once and reentrant handlers work as usual.
                stream.removeListener('error', handleError);
                return;
            }
            if (count === 1) {
                expected.delete(observed);
            } else {
                expected.set(observed, count - 1);
            }
            if (stream.listenerCount('error') === 0) {
                stream.on('error', handleError);
            }
        };
        state.pending = expected;
        stream.on(external_node_events_.errorMonitor, observeError);
        if (stream.listenerCount('error') === 0) {
            stream.on('error', handleError);
        }
        // Several write callbacks can precede their events in the same turn. Keep
        // one bounded listener for their exact errors, including writes at dispose.
        setImmediate(()=>{
            stream.removeListener('error', handleError);
            stream.removeListener(external_node_events_.errorMonitor, observeError);
            delete state.pending;
        }).unref();
    }
    constructor(){
        this.depth = 0;
    }
}
const adapterConsoleWrites = new ConsoleWriteGuard();
/** Scope a dedicated Console without permanently replacing a shared stream method. */ const withConsoleOutput = (stream, operation)=>{
    const descriptor = Object.getOwnPropertyDescriptor(stream, 'write');
    const originalWrite = stream.write;
    const replacement = function(...args) {
        return adapterConsoleWrites.write(this, originalWrite, args);
    };
    const installed = Reflect.defineProperty(stream, 'write', {
        ...descriptor && 'value' in descriptor ? descriptor : {
            configurable: true,
            writable: true
        },
        value: replacement
    });
    if (!installed) {
        return operation();
    }
    try {
        return adapterConsoleWrites.run(operation);
    } finally{
        if (stream.write === replacement) {
            if (descriptor) {
                Reflect.defineProperty(stream, 'write', descriptor);
            } else {
                Reflect.deleteProperty(stream, 'write');
            }
        }
    }
};

;

export { outputs, wrappedCallbacks, outputState, consoleOutputErrorCode, observeConsoleOutputFailure, notifyFailure, keepErrorListenerUntilCallbackReturns, ConsoleWriteGuard, adapterConsoleWrites, withConsoleOutput };
