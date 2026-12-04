import { registerDesktopWebRuntimeNextStackFormatter } from '../../../startup-error/utils';
import __http_module from 'node:http'; const external_node_http_default = () => __http_module;
import { createAuthenticatedRequestListener } from './utils';
import { hasMatchingDesktopWebRuntimeSecret } from './utils';
import { DESKTOP_WEB_RUNTIME_AUTH_HEADER } from '../../../../consts';
import { serializeDesktopWebRuntimeHealthObservation } from '../../../health-error/utils';
import { DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER } from '../../../health-error/consts';
import { serializeDesktopWebRuntimeHealthErrorHeader } from '../../../health-error/utils';
import { DESKTOP_WEB_RUNTIME_HOST_PARENT_PORT } from '../../consts';
import { DesktopWebRuntimeServerConfiguration } from './modules/configuration/index';
import { DesktopWebRuntimeSelfFetch } from './modules/self-fetch/index';
import { DesktopWebRuntimeHostDiagnostics } from '../diagnostics/index';
import { DesktopWebRuntimeHostHealthDiagnostics } from '../health-diagnostics/index';
import * as external_node_path_ from 'node:path';
import * as external_node_module_namespaceObject from 'node:module';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';


















class DesktopWebRuntimeHostServer {
    async launch(message) {
        for (const [key, value] of Object.entries(message.environment)){
            process.env[key] = value;
        }
        const runtimeDirectory = (0,external_node_path_.dirname)(message.serverPath);
        this.diagnostics.reportStartupPhase('configuration_read');
        const nextConfig = await this.configuration.read(runtimeDirectory, (evidence)=>{
            this.diagnostics.reportResourceDiagnostic(evidence);
        });
        const requireRuntime = (0,external_node_module_namespaceObject.createRequire)(message.serverPath);
        process.env.BUILD_INFO_FILE_PATH = (0,external_node_path_.join)(runtimeDirectory, 'public', 'build-info.json');
        process.env.DESKTOP_WEB_RUNTIME_ROOT = runtimeDirectory;
        // Next's private listener URL is not the protocol-served document origin.
        process.env.DESKTOP_WEB_RUNTIME_SURFACE_ORIGIN = message.surfaceOrigin;
        if (message.sceneParentOrigin === undefined) {
            delete process.env.DESKTOP_WEB_RUNTIME_SCENE_PARENT_ORIGIN;
        } else {
            process.env.DESKTOP_WEB_RUNTIME_SCENE_PARENT_ORIGIN = message.sceneParentOrigin;
        }
        process.env.__NEXT_PRIVATE_STANDALONE_CONFIG = JSON.stringify(nextConfig);
        this.diagnostics.reportStartupPhase('self_fetch_init');
        await this.selfFetch.start(message);
        this.installServerGuard(message);
        this.diagnostics.reportStartupPhase('next_load');
        let startServer;
        try {
            this.diagnostics.reportStartupPhase('next_entry_load');
            requireRuntime('next');
            this.diagnostics.reportStartupPhase('next_server_load');
            startServer = requireRuntime('next/dist/server/lib/start-server').startServer;
        } finally{
            // Next can install its formatter before a later module import fails. Read only
            // its initialized cache so that failure diagnostics retain those original frames.
            registerDesktopWebRuntimeNextStackFormatter(requireRuntime);
        }
        this.diagnostics.reportStartupPhase('next_start');
        await startServer({
            allowRetry: false,
            config: nextConfig,
            dir: runtimeDirectory,
            hostname: new URL(message.surfaceOrigin).hostname,
            isDev: false,
            keepAliveTimeout: this.readKeepAliveTimeout(),
            // Next needs an absolute logical origin for Proxy and Server Actions. This
            // default HTTP port is URL metadata only: installServerGuard binds IPC.
            port: 80
        });
        this.diagnostics.reportStartupPhase('next_ready');
    }
    dispose() {
        if (this.guardedCreateServer === (external_node_http_default()).createServer && this.originalCreateServer) {
            (external_node_http_default()).createServer = this.originalCreateServer;
        }
        this.originalCreateServer = undefined;
        this.guardedCreateServer = undefined;
        this.selfFetch.dispose();
    }
    installServerGuard(message) {
        const originalCreateServer = (external_node_http_default()).createServer;
        const guardedCreateServer = (...arguments_)=>{
            (external_node_http_default()).createServer = originalCreateServer;
            const requestListenerIndex = arguments_.findIndex((argument)=>typeof argument === 'function');
            const requestListener = arguments_[requestListenerIndex];
            if (!requestListener) {
                throw new Error('The packaged Next runtime did not provide an HTTP request listener.');
            }
            arguments_[requestListenerIndex] = createAuthenticatedRequestListener(requestListener, message.token, message.nonce, message.surfaceOrigin, (listener, request, response)=>{
                this.healthDiagnostics.observeRequest(listener, request, response);
            }, (_request, response)=>{
                this.respondToHealthDiagnostic(response);
            });
            const server = Reflect.apply(originalCreateServer, (external_node_http_default()), arguments_);
            const originalListen = server.listen.bind(server);
            process.title = 'Today Web Runtime';
            server.listen = (..._arguments)=>{
                this.diagnostics.reportStartupPhase('endpoint_bind');
                return originalListen(message.endpointPath);
            };
            server.prependListener('upgrade', (request, socket)=>{
                if (!hasMatchingDesktopWebRuntimeSecret(request.headers[DESKTOP_WEB_RUNTIME_AUTH_HEADER], message.token)) {
                    socket.destroy();
                }
            });
            server.once('listening', ()=>{
                const address = server.address();
                if (address !== message.endpointPath) {
                    throw new Error('The packaged Next runtime did not bind its private IPC endpoint.');
                }
                this.diagnostics.reportStartupPhase('endpoint_bound');
                const listeningMessage = {
                    type: 'listening',
                    endpointPath: address,
                    nonce: message.nonce
                };
                this.parentPort.postMessage(listeningMessage);
                this.diagnostics.reportStartupPhase('listening_proof_sent');
            });
            return server;
        };
        this.originalCreateServer = originalCreateServer;
        this.guardedCreateServer = guardedCreateServer;
        (external_node_http_default()).createServer = guardedCreateServer;
    }
    readKeepAliveTimeout() {
        const keepAliveTimeout = Number(process.env.KEEP_ALIVE_TIMEOUT);
        if (!Number.isFinite(keepAliveTimeout) || keepAliveTimeout < 0) {
            return undefined;
        }
        return keepAliveTimeout;
    }
    async respondToHealthDiagnostic(response) {
        try {
            const snapshot = await this.healthDiagnostics.collectSnapshot();
            if (response.destroyed) {
                return;
            }
            const observation = serializeDesktopWebRuntimeHealthObservation(this.healthDiagnostics.getObservation());
            if (observation !== undefined) {
                response.setHeader(DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER, observation);
            }
            if (snapshot.outcome === 'collected') {
                const body = serializeDesktopWebRuntimeHealthErrorHeader(snapshot.healthError);
                if (body === undefined) {
                    response.statusCode = 503;
                    response.end();
                    return;
                }
                response.statusCode = 200;
                response.setHeader('content-type', 'application/json');
                response.end(body);
                return;
            }
            response.statusCode = snapshot.outcome === 'empty' ? 204 : snapshot.outcome === 'timed_out' ? 408 : 409;
            response.end();
        } catch  {
            try {
                if (!response.headersSent && !response.destroyed) {
                    response.statusCode = 503;
                    response.end();
                }
            } catch  {
            // A failed private diagnostic response must not affect the original request.
            }
        }
    }
}
__decorate([
    inject(DESKTOP_WEB_RUNTIME_HOST_PARENT_PORT),
    __metadata("design:type", typeof DesktopWebRuntimeHostParentPort === "undefined" ? Object : DesktopWebRuntimeHostParentPort)
], DesktopWebRuntimeHostServer.prototype, "parentPort", void 0);
__decorate([
    inject(DesktopWebRuntimeServerConfiguration),
    __metadata("design:type", typeof DesktopWebRuntimeServerConfiguration === "undefined" ? Object : DesktopWebRuntimeServerConfiguration)
], DesktopWebRuntimeHostServer.prototype, "configuration", void 0);
__decorate([
    inject(DesktopWebRuntimeSelfFetch),
    __metadata("design:type", typeof DesktopWebRuntimeSelfFetch === "undefined" ? Object : DesktopWebRuntimeSelfFetch)
], DesktopWebRuntimeHostServer.prototype, "selfFetch", void 0);
__decorate([
    inject(DesktopWebRuntimeHostDiagnostics),
    __metadata("design:type", typeof DesktopWebRuntimeHostDiagnostics === "undefined" ? Object : DesktopWebRuntimeHostDiagnostics)
], DesktopWebRuntimeHostServer.prototype, "diagnostics", void 0);
__decorate([
    inject(DesktopWebRuntimeHostHealthDiagnostics),
    __metadata("design:type", typeof DesktopWebRuntimeHostHealthDiagnostics === "undefined" ? Object : DesktopWebRuntimeHostHealthDiagnostics)
], DesktopWebRuntimeHostServer.prototype, "healthDiagnostics", void 0);
DesktopWebRuntimeHostServer = __decorate([
    injectable()
], DesktopWebRuntimeHostServer);

;

export { DesktopWebRuntimeHostServer };
