import { stripHopByHopHeaders } from './utils';
import { utils_asError } from './utils';
import { createDecoders } from './utils';
import * as external_node_http_ from 'node:http';
import * as external_node_stream_ from 'node:stream';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';







class DesktopWebRuntimeIpcHttp {
    open(socketPath) {
        this.close();
        if (!socketPath) {
            throw new Error('The private Web runtime IPC endpoint is required.');
        }
        this.socketPath = socketPath;
        this.agent = new external_node_http_.Agent({
            keepAlive: true,
            maxSockets: 64,
            maxFreeSockets: 8,
            // An explicit empty proxy configuration also isolates this Agent from global
            // NODE_USE_ENV_PROXY and HTTP_PROXY settings used by cloud requests.
            proxyEnv: {}
        });
    }
    async fetch(request) {
        const agent = this.agent;
        const socketPath = this.socketPath;
        if (!agent || !socketPath) {
            throw new Error('The private Web runtime transport is closed.');
        }
        request.signal.throwIfAborted();
        const url = new URL(request.url);
        const headers = new Headers(request.headers);
        stripHopByHopHeaders(headers);
        headers.set('host', url.host);
        // IPC gains nothing from compressing local bytes. Still decode a server that
        // sends compressed content, matching fetch's body semantics without exposing
        // a compressed Content-Length on the decoded protocol Response.
        headers.set('accept-encoding', 'identity');
        return new Promise((resolveResponse, reject)=>{
            let client;
            let incoming;
            let upload;
            let decoders = [];
            let bodyController;
            let finished = false;
            const cleanup = ()=>{
                request.signal.removeEventListener('abort', handleAbort);
                this.activeRequests.delete(fail);
            };
            const destroyStreams = (error)=>{
                upload?.destroy(error);
                incoming?.destroy(error);
                for (const decoder of decoders){
                    decoder.destroy(error);
                }
                client?.destroy(error);
            };
            const fail = (error)=>{
                if (finished) {
                    return;
                }
                finished = true;
                cleanup();
                bodyController?.error(error);
                reject(error);
                destroyStreams(error);
            };
            const handleAbort = ()=>{
                fail(utils_asError(request.signal.reason));
            };
            const complete = ()=>{
                finished = true;
                cleanup();
                // An early final response can leave the upload producer running. That
                // connection cannot be reused because its request body is incomplete.
                if (upload && !upload.readableEnded) {
                    upload.destroy();
                    client?.destroy();
                }
            };
            const handleResponse = (response)=>{
                incoming = response;
                response.once('error', fail);
                if (finished) {
                    response.destroy();
                    return;
                }
                try {
                    const responseHeaders = new Headers();
                    for(let index = 0; index < response.rawHeaders.length; index += 2){
                        responseHeaders.append(response.rawHeaders[index], response.rawHeaders[index + 1]);
                    }
                    stripHopByHopHeaders(responseHeaders);
                    const status = response.statusCode ?? 500;
                    const hasBody = request.method !== 'HEAD' && ![
                        204,
                        205,
                        304
                    ].includes(status);
                    if (!hasBody) {
                        response.once('end', complete);
                        response.resume();
                        resolveResponse(new Response(null, {
                            headers: responseHeaders,
                            status,
                            statusText: response.statusMessage
                        }));
                        return;
                    }
                    decoders = createDecoders(responseHeaders.get('content-encoding'));
                    if (decoders.length > 0) {
                        responseHeaders.delete('content-encoding');
                        responseHeaders.delete('content-length');
                    }
                    const source = decoders.at(-1) ?? response;
                    const sourceReader = external_node_stream_.Readable.toWeb(source, {
                        strategy: {
                            highWaterMark: 64 * 1024,
                            size: (chunk)=>chunk.byteLength
                        }
                    }).getReader();
                    const body = new ReadableStream({
                        start (controller) {
                            bodyController = controller;
                        },
                        async pull (controller) {
                            try {
                                const chunk = await sourceReader.read();
                                if (finished) {
                                    return;
                                }
                                if (chunk.done) {
                                    complete();
                                    controller.close();
                                    return;
                                }
                                controller.enqueue(chunk.value);
                            } catch (error) {
                                fail(utils_asError(error));
                            }
                        },
                        async cancel (reason) {
                            finished = true;
                            cleanup();
                            destroyStreams();
                            try {
                                await sourceReader.cancel(reason);
                            } catch  {
                            // The socket may have already failed while Chromium cancelled.
                            }
                        }
                    });
                    if (decoders.length > 0) {
                        (0,external_node_stream_.pipeline)([
                            response,
                            ...decoders
                        ], (error)=>{
                            if (error) {
                                fail(error);
                            }
                        });
                    }
                    resolveResponse(new Response(body, {
                        headers: responseHeaders,
                        status,
                        statusText: response.statusMessage
                    }));
                } catch (error) {
                    fail(utils_asError(error));
                }
            };
            this.activeRequests.add(fail);
            request.signal.addEventListener('abort', handleAbort, {
                once: true
            });
            try {
                client = (0,external_node_http_.request)({
                    agent,
                    socketPath,
                    method: request.method,
                    path: `${url.pathname}${url.search}`,
                    headers: Object.fromEntries(headers)
                }, handleResponse);
                // A peer EOF can emit an error before fail() destroys the request with that
                // same error. Keep listening through teardown so its second emission stays local.
                client.on('error', fail);
                client.once('upgrade', (_response, socket)=>{
                    socket.destroy();
                    fail(new Error('The private Web runtime does not accept protocol upgrades.'));
                });
                if (request.body) {
                    // DOM and @types/node declare the same native stream with different
                    // BYOB generic constraints. No runtime conversion is needed here.
                    upload = external_node_stream_.Readable.fromWeb(request.body);
                    upload.once('error', fail);
                    upload.pipe(client);
                } else {
                    client.end();
                }
                if (request.signal.aborted) {
                    handleAbort();
                }
            } catch (error) {
                fail(utils_asError(error));
            }
        });
    }
    close() {
        const agent = this.agent;
        this.agent = undefined;
        this.socketPath = undefined;
        for (const fail of this.activeRequests){
            fail(new Error('The private Web runtime transport was stopped.'));
        }
        agent?.destroy();
    }
    constructor(){
        this.activeRequests = new Set();
    }
}
DesktopWebRuntimeIpcHttp = __decorate([
    injectable()
], DesktopWebRuntimeIpcHttp);

;

export { DesktopWebRuntimeIpcHttp };
