import { DESKTOP_WEB_RUNTIME_HEALTH_ERROR_CHANNEL } from '../../../health-error/consts';
import { DESKTOP_WEB_RUNTIME_HEALTH_PATH } from '../../../../consts';
import { serializeDesktopWebRuntimeHealthErrorHeader } from '../../../health-error/utils';
import { DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER } from '../../../health-error/consts';
import { inspectDesktopWebRuntimeHealthConsole } from './console';
import { parseDesktopWebRuntimeHealthError } from '../../../health-error/utils';
import { projectDesktopWebRuntimeStartupError } from '../../../startup-error/utils';
import { preferDesktopWebRuntimeHealthError } from '../../../health-error/utils';
import * as external_node_diagnostics_channel_ from 'node:diagnostics_channel';
import * as external_node_v8_namespaceObject from 'node:v8';
import * as external_node_util_ from 'node:util';
import * as external_node_async_hooks_ from 'node:async_hooks';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';













// Keep room for the authenticated IPC response inside the unchanged 200ms parent budget.
const POST_SETTLEMENT_DRAIN_MS = 150;
const preferConsoleObservation = (current, next)=>{
    const priority = {
        none: 0,
        rejected: 0,
        inspection_failed: 0,
        formatted: 1,
        native: 2
    };
    if (current && priority[current.projection] > 0 && priority[current.projection] >= priority[next.projection]) {
        return Object.freeze({
            ...current,
            callCount: Math.max(current.callCount, next.callCount)
        });
    }
    return next;
};
class DesktopWebRuntimeHostHealthDiagnostics {
    start(listener, push) {
        if (this.listener) {
            return;
        }
        (0,external_node_diagnostics_channel_.subscribe)(DESKTOP_WEB_RUNTIME_HEALTH_ERROR_CHANNEL, this.handleRequestError);
        this.listener = listener;
        this.push = push;
    }
    dispose() {
        if (!this.listener) {
            return;
        }
        this.listener = undefined;
        this.push = undefined;
        if (this.probe) {
            this.finish(this.probe);
            this.probe = undefined;
        }
        try {
            (0,external_node_diagnostics_channel_.unsubscribe)(DESKTOP_WEB_RUNTIME_HEALTH_ERROR_CHANNEL, this.handleRequestError);
        } catch  {
        // Optional diagnostics must not prevent child shutdown.
        }
    }
    observeRequest(listener, request, response) {
        if (!this.listener || this.probe !== undefined || request.method !== 'GET' || request.url !== DESKTOP_WEB_RUNTIME_HEALTH_PATH) {
            return listener(request, response);
        }
        let complete = ()=>{};
        const completion = new Promise((resolve)=>{
            complete = resolve;
        });
        const context = {
            complete,
            completion,
            response,
            startedAt: performance.now(),
            timings: {},
            observation: this.emptyObservation(true),
            publishedCount: 0,
            ordinaryPublishedCount: 0
        };
        const writeHead = response.writeHead;
        this.probe = context;
        this.armDeadline(context, (/* inlined export .DESKTOP_WEB_RUNTIME_START_TIMEOUT_MS */45000));
        this.publish(context, true);
        try {
            response.once('finish', ()=>{
                context.timings.finishedMs = this.elapsed(context);
                this.publish(context, true);
            });
        } catch  {
        // Optional finish observation must preserve the original request.
        }
        try {
            response.writeHead = (...args)=>{
                try {
                    const statusCode = args[0];
                    const header = serializeDesktopWebRuntimeHealthErrorHeader(context.diagnostic);
                    if (!context.headersHandled && statusCode >= 500 && !response.headersSent && header !== undefined) {
                        response.setHeader(DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER, header);
                        if (context.diagnostic) {
                            try {
                                this.listener?.(context.diagnostic);
                            } catch  {
                            // The same response retains its diagnostic even if best-effort IPC fails.
                            }
                        }
                    }
                } catch  {
                // An optional diagnostic must not change the original response.
                }
                if (!context.headersHandled) {
                    context.headersHandled = true;
                    context.status = args[0];
                    if (args[0] >= 500) {
                        this.armDeadline(context, (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_DIAGNOSTIC_TIMEOUT_MS */200));
                    } else {
                        this.finish(context);
                    }
                }
                const result = Reflect.apply(writeHead, response, args);
                context.observation.responseHeaders = true;
                context.observation.responseStatus = args[0];
                context.timings.headersMs = this.elapsed(context);
                this.publish(context, true);
                return result;
            };
        } catch  {
            this.finish(context);
            return listener(request, response);
        }
        // Observe settlement without attaching a handler to the original Promise. In
        // particular, an original rejection must retain its unhandled-rejection identity.
        const synchronouslySettled = new WeakSet();
        let calling = true;
        let target;
        try {
            const stopHook = external_node_v8_namespaceObject.promiseHooks.createHook({
                settled: (promise)=>{
                    try {
                        if (calling) {
                            synchronouslySettled.add(promise);
                        } else if (promise === target) {
                            context.observation.listenerSettled = true;
                            context.timings.listenerSettledMs ??= this.elapsed(context);
                            target = undefined;
                            // V8 hook disposal stays outside the settlement callback. A 500 with
                            // no usable Error retains only its existing bounded diagnostic window.
                            queueMicrotask(()=>this.finishListener(context));
                        }
                    } catch  {
                    // A V8 promise hook must never throw or run application callbacks.
                    }
                }
            });
            context.stopHook = ()=>{
                stopHook();
            };
        } catch  {
            this.finish(context);
        }
        try {
            const result = this.requests.run(context, ()=>listener(request, response));
            calling = false;
            if (external_node_util_.types.isPromise(result) && !context.closed) {
                target = result;
                if (synchronouslySettled.has(result)) {
                    context.observation.listenerSettled = true;
                    this.finishListener(context);
                    target = undefined;
                }
            } else {
                context.observation.listenerSettled = true;
                this.finishListener(context);
            }
            return result;
        } catch (error) {
            calling = false;
            context.observation.listenerSettled = true;
            this.record(error, 'request_listener_error', context);
            this.finishListener(context);
            throw error;
        }
    }
    getObservation() {
        const context = this.probe;
        if (!context) {
            return this.emptyObservation(false);
        }
        return {
            ...context.observation,
            responseFinished: context.response.writableFinished === true,
            timings: {
                ...context.timings,
                elapsedMs: this.elapsed(context)
            }
        };
    }
    emptyObservation(requestReceived) {
        return {
            requestReceived,
            responseHeaders: false,
            responseFinished: false,
            listenerSettled: false,
            requestErrorObserved: false,
            consoleErrorObserved: false,
            nativeErrorObserved: false,
            errorProjectionRejected: false,
            errorAccepted: false,
            timedOut: false
        };
    }
    async collectSnapshot() {
        const context = this.probe;
        if (!context || context.status === undefined || context.status < 500 || context.collected) {
            return {
                outcome: 'unavailable'
            };
        }
        context.collected = true;
        await context.completion;
        if (context.timedOut) {
            return {
                outcome: 'timed_out'
            };
        }
        if (!context.diagnostic) {
            return {
                outcome: 'empty'
            };
        }
        return {
            outcome: 'collected',
            healthError: context.diagnostic
        };
    }
    armDeadline(context, timeoutMs) {
        if (context.closed) {
            return;
        }
        clearTimeout(context.timer);
        context.deadlineAt = performance.now() + timeoutMs;
        context.timer = setTimeout(()=>{
            context.timedOut = !context.observation.listenerSettled;
            context.observation.timedOut = context.timedOut;
            this.finish(context);
        }, timeoutMs);
        context.timer.unref();
    }
    finish(context) {
        if (context.closed) {
            return;
        }
        context.closed = true;
        clearTimeout(context.timer);
        try {
            context.stopHook?.();
        } catch  {
        // Optional diagnostics must not affect a request or process shutdown.
        }
        context.stopHook = undefined;
        context.complete();
        this.publish(context, true);
    }
    elapsed(context) {
        return Math.min(60000, Math.max(0, Math.round(performance.now() - context.startedAt)));
    }
    finishListener(context) {
        context.observation.listenerSettled = true;
        context.timings.listenerSettledMs ??= this.elapsed(context);
        try {
            context.stopHook?.();
        } catch  {
        // Promise observation is optional and must not change settlement.
        }
        context.stopHook = undefined;
        if ((context.status ?? 0) >= 500 && !context.diagnostic && !context.closed) {
            const remaining = Math.max(0, (context.deadlineAt ?? performance.now()) - performance.now());
            this.armDeadline(context, Math.min(remaining, POST_SETTLEMENT_DRAIN_MS));
            this.publish(context, true);
            return;
        }
        this.finish(context);
    }
    publish(context, important = false) {
        if (!this.push || this.probe !== context || context.publishedCount >= 16 || !important && context.ordinaryPublishedCount >= 8) {
            return;
        }
        try {
            const snapshot = {
                observation: this.getObservation(),
                ...context.diagnostic ? {
                    healthError: context.diagnostic
                } : {}
            };
            const key = JSON.stringify(snapshot);
            if (key === context.publishedKey) {
                return;
            }
            context.publishedKey = key;
            context.publishedCount += 1;
            if (!important) {
                context.ordinaryPublishedCount += 1;
            }
            this.push(snapshot);
        } catch  {
        // A bounded nonce-authenticated IPC copy must never affect the primary request.
        }
    }
    observeConsoleError(arguments_) {
        const context = this.requests.getStore();
        if (!this.listener) {
            return;
        }
        if (!context) {
            const probe = this.probe;
            if (probe && !probe.closed && (probe.status ?? 0) >= 500) {
                probe.observation.consoleOutsideContextCount = Math.min(1024, (probe.observation.consoleOutsideContextCount ?? 0) + 1);
                this.publish(probe);
            }
            return;
        }
        if (context.closed) {
            return;
        }
        context.timings.lastConsoleMs = this.elapsed(context);
        try {
            const result = inspectDesktopWebRuntimeHealthConsole(arguments_, {
                callCount: Math.min(1024, (context.observation.console?.callCount ?? 0) + 1),
                afterHeaders: context.headersHandled === true,
                afterFinish: context.response.writableFinished === true,
                afterListenerSettled: context.observation.listenerSettled
            });
            const previous = context.observation.console;
            let consoleObservation = result.observation;
            if (context.observation.listenerSettled) {
                if (result.diagnostic) {
                    const { name, code, locations } = result.diagnostic.error;
                    consoleObservation = {
                        ...result.observation,
                        detachedError: {
                            ...name === undefined ? {} : {
                                name
                            },
                            ...code === undefined ? {} : {
                                code
                            },
                            ...locations === undefined ? {} : {
                                locations
                            }
                        }
                    };
                }
                context.observation.console = preferConsoleObservation(previous, consoleObservation);
                this.publish(context, result.diagnostic !== undefined);
                return;
            }
            context.observation.console = preferConsoleObservation(previous, consoleObservation);
            context.observation.consoleErrorObserved = true;
            context.observation.nativeErrorObserved ||= result.observation.nativeErrorIndex !== undefined;
            context.observation.errorProjectionRejected ||= result.observation.projection === 'rejected' || result.observation.projection === 'inspection_failed';
            if (result.diagnostic) {
                this.accept(context, result.diagnostic);
            }
        } catch  {
        // Optional value-shape inspection must not change console output or its result.
        } finally{
            this.publish(context);
        }
    }
    record(error, source, context = this.requests.getStore()) {
        if (!context || context.closed || context.observation.listenerSettled && source !== 'request_listener_error' || !this.listener) {
            return;
        }
        context.observation.nativeErrorObserved ||= external_node_util_.types.isNativeError(error);
        const projected = parseDesktopWebRuntimeHealthError({
            error: projectDesktopWebRuntimeStartupError(error),
            source
        });
        if (!projected) {
            context.observation.errorProjectionRejected = true;
            return;
        }
        this.accept(context, projected);
    }
    accept(context, projected) {
        context.observation.errorAccepted = true;
        const diagnostic = preferDesktopWebRuntimeHealthError(context.diagnostic, projected);
        if (diagnostic === context.diagnostic) {
            return;
        }
        context.diagnostic = diagnostic;
        this.publish(context, true);
    }
    constructor(){
        this.requests = new external_node_async_hooks_.AsyncLocalStorage();
        this.handleRequestError = (message)=>{
            const context = this.requests.getStore();
            if (!context || context.closed || context.observation.listenerSettled || !this.listener) {
                return;
            }
            context.observation.requestErrorObserved = true;
            context.timings.requestErrorMs = this.elapsed(context);
            try {
                if (message === null || typeof message !== 'object' || external_node_util_.types.isProxy(message)) {
                    context.observation.errorProjectionRejected = true;
                    return;
                }
                const error = Object.getOwnPropertyDescriptor(message, 'error');
                if (error && 'value' in error) {
                    this.record(error.value, 'next_request_error');
                } else {
                    context.observation.errorProjectionRejected = true;
                }
            } catch  {
            // A channel subscriber must not throw into Next or a later process tick.
            } finally{
                this.publish(context);
            }
        };
    }
}
DesktopWebRuntimeHostHealthDiagnostics = __decorate([
    injectable()
], DesktopWebRuntimeHostHealthDiagnostics);

;

export { POST_SETTLEMENT_DRAIN_MS, preferConsoleObservation, DesktopWebRuntimeHostHealthDiagnostics };
