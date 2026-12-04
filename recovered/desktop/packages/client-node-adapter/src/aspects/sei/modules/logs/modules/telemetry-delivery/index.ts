import { TelemetryDelivery } from '../../../../../../../../utils/src/telemetry-delivery/index';
import * as external_node_https_namespaceObject from 'node:https';
import * as external_node_http_ from 'node:http';
import { suppressTracing as trace_suppressTracing, createTransport } from '@sentry/core';
import * as external_node_stream_ from 'node:stream';
import * as external_node_zlib_ from 'node:zlib';
import * as external_node_async_hooks_ from 'node:async_hooks';









const telemetryDelivery = new TelemetryDelivery('node');
const SENTRY_GZIP_THRESHOLD_BYTES = 32 * 1024;
// The SDK owns this outer deadline. The transport below owns all retries and individual timeouts.
const NODE_TELEMETRY_SDK_TIMEOUT_MS = TelemetryDelivery.budgetMs() + 1000;
const createNodePostHogFetch = (onFailure, lifetime)=>async (url, options)=>{
        const signals = [
            lifetime,
            options.signal
        ].filter((signal)=>signal !== undefined);
        return await telemetryDelivery.send({
            send: async (signal)=>await fetch(url, {
                    ...options,
                    signal
                }),
            getResponse: (response)=>({
                    status: response.status,
                    retryAfter: response.headers.get('retry-after')
                }),
            releaseResponse: async (response)=>await response.body?.cancel(),
            ...signals.length === 0 ? {} : {
                signal: AbortSignal.any(signals)
            },
            onFailure
        });
    };
const firstHeader = (value)=>{
    if (Array.isArray(value)) {
        return value[0] ?? null;
    }
    return value ?? null;
};
const sentryRetryAfter = (response)=>{
    const retryAfter = response.headers?.['retry-after'] ?? null;
    if (response.statusCode !== 429) {
        return retryAfter;
    }
    const sentryLimits = response.headers?.['x-sentry-rate-limits'];
    if (sentryLimits) {
        // The serialized envelope may mix categories. Honor the longest advertised wait.
        const seconds = sentryLimits.split(',').map((limit)=>{
            const parsed = Number.parseInt(limit.split(':', 1)[0] ?? '', 10);
            return Number.isFinite(parsed) && parsed >= 0 ? parsed : 60;
        });
        return String(Math.max(...seconds));
    }
    // Match the SDK's fallback backoff for a bare 429.
    return retryAfter ?? '60';
};
const drainResponse = (response)=>{
    // Headers establish the send outcome. Draining allows the agent to release the socket.
    response.once('error', ()=>{});
    response.resume();
};
const createSentryRequest = (options)=>{
    const url = new URL(options.url);
    const isHttps = url.protocol === 'https:';
    if (!isHttps && url.protocol !== 'http:') {
        throw new TypeError('Unsupported Sentry transport protocol.');
    }
    const proxy = options.proxy || (isHttps ? process.env['https_proxy'] : undefined) || process.env['http_proxy'];
    const proxyEnv = proxy ? {
        http_proxy: proxy,
        https_proxy: proxy,
        no_proxy: process.env['no_proxy']
    } : undefined;
    const agentOptions = {
        keepAlive: options.keepAlive ?? false,
        maxSockets: 30,
        ...proxyEnv === undefined ? {} : {
            proxyEnv
        }
    };
    const agent = isHttps ? new external_node_https_namespaceObject.Agent(agentOptions) : new external_node_http_.Agent(agentOptions);
    const request = options.httpModule ? options.httpModule.request.bind(options.httpModule) : isHttps ? external_node_https_namespaceObject.request : external_node_http_.request;
    return (body, signal)=>new Promise((resolve, reject)=>{
            trace_suppressTracing(()=>{
                const compress = body.length > SENTRY_GZIP_THRESHOLD_BYTES;
                const req = request({
                    method: 'POST',
                    agent,
                    ca: options.caCerts,
                    headers: {
                        ...options.headers,
                        ...compress ? {
                            'content-encoding': 'gzip'
                        } : {}
                    },
                    hostname: url.hostname.replace(/^\[|\]$/gu, ''),
                    path: url.pathname + url.search,
                    port: url.port,
                    protocol: url.protocol,
                    signal
                }, (response)=>{
                    if ('resume' in response) {
                        drainResponse(response);
                    } else {
                        response.on('data', ()=>{});
                    }
                    resolve({
                        ...response.statusCode === undefined ? {} : {
                            statusCode: response.statusCode
                        },
                        headers: {
                            'retry-after': firstHeader(response.headers['retry-after']),
                            'x-sentry-rate-limits': firstHeader(response.headers['x-sentry-rate-limits'])
                        }
                    });
                });
                req.once('error', reject);
                if (compress) {
                    (0,external_node_stream_.pipeline)(external_node_stream_.Readable.from([
                        body
                    ]), (0,external_node_zlib_.createGzip)(), req, (error)=>{
                        if (error) {
                            reject(error);
                        }
                    });
                    return;
                }
                req.end(body);
            });
        });
};
const makeRetryingNodeSentryTransport = (onFailure, lifetime)=>(options)=>{
        let request;
        const outcomeReport = new external_node_async_hooks_.AsyncLocalStorage();
        // Give Sentry one logical send. Its serialization, buffer and rate-limit handling
        // surround the physical attempts, including retries after HTTP 429.
        const transport = createTransport(options, async ({ body })=>{
            const send = async (signal)=>{
                request ??= createSentryRequest(options);
                return await request(body, signal);
            };
            if (outcomeReport.getStore()) {
                // Sentry's own reports about discarded envelopes get one best-effort send.
                // A failed outcome report must not generate another terminal diagnostic.
                return await send(AbortSignal.timeout(lifetime?.aborted ? 1000 : TelemetryDelivery.defaultTimeoutMs));
            }
            return await telemetryDelivery.send({
                send,
                getResponse: (response)=>({
                        ...response.statusCode === undefined ? {} : {
                            status: response.statusCode
                        },
                        retryAfter: sentryRetryAfter(response)
                    }),
                ...lifetime === undefined ? {} : {
                    signal: lifetime
                },
                onFailure
            });
        });
        return {
            flush: transport.flush,
            send: (envelope)=>{
                if (envelope[1].length > 0 && envelope[1].every(([header])=>header.type === 'client_report')) {
                    return outcomeReport.run(true, ()=>transport.send(envelope));
                }
                return transport.send(envelope);
            }
        };
    };

;

export { telemetryDelivery, SENTRY_GZIP_THRESHOLD_BYTES, NODE_TELEMETRY_SDK_TIMEOUT_MS, createNodePostHogFetch, firstHeader, sentryRetryAfter, drainResponse, createSentryRequest, makeRetryingNodeSentryTransport };
