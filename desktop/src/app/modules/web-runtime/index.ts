import { join } from 'node:path';
import { localLoginResponse } from '../local-login/index.mjs';
import { forwardLocalApiRequest } from '../local-api/index.mjs';
import { resolveLocalApiTarget } from '../local-api/utils.mjs';
import { cloudAccountProfiles } from '../../../consts/account';
import { isDesktopSceneParentOrigin } from './modules/runtime-host/utils';
import { base_RuntimeEnvironment } from '../../../../packages/platform-interface/contract/base';
import { DESKTOP_WEB_RUNTIME_ENDPOINTS } from './consts';
import { buildDesktopWebRuntimeProcessEnvironment } from './utils';
import { buildDesktopWebRuntimeEnvironment } from './utils';
import { promises_ } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { desktopWebRuntimeResourceErrorCode } from './modules/resource-diagnostics/index';
import { readDesktopWebRuntimeJson } from './modules/resource-diagnostics/index';
import { resolveDesktopDeepLinkScheme } from '../../../consts/deep-link';
import { DESKTOP_WEB_RUNTIME_HEALTH_DIAGNOSTIC_PATH } from './modules/health-error/consts';
import { DESKTOP_WEB_RUNTIME_AUTH_HEADER } from './consts';
import { DESKTOP_WEB_RUNTIME_PROBE_HEADER } from './consts';
import { DESKTOP_WEB_RUNTIME_PROBE_RESPONSE_HEADER } from './consts';
import { parseDesktopWebRuntimeHealthObservationHeader } from './modules/health-error/utils';
import { DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER } from './modules/health-error/consts';
import { readDesktopWebRuntimeHealthDiagnostic } from './modules/health-error/read-response';
import { DESKTOP_WEB_RUNTIME_HEALTH_PATH } from './consts';
import { parseDesktopWebRuntimeHealthErrorHeader } from './modules/health-error/utils';
import { DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER } from './modules/health-error/consts';
import { FILE_PREVIEW_PRIVATE_REQUEST_HEADERS } from './modules/file-cache/consts';
import { DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER } from './consts';
import { DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER } from './consts';
import { ClientNodeAdapter } from '../../../../packages/client-node-adapter/src/adapter/index';
import { DesktopAssets } from '../assets/index';
import { DesktopConfiguration } from '../configuration/index';
import { DesktopRequestLanguage } from '../request-language/index';
import { DesktopWebRuntimeCookieBridge } from './modules/cookie-bridge/index';
import { DesktopFileCache } from './modules/file-cache/index';
import { DesktopSystemFilePreview } from './modules/system-file-preview/index';
import { DesktopWebRuntimeDiagnostics } from './modules/runtime-diagnostics/index';
import { DesktopStartupDiagnostics } from '../startup-diagnostics/index';
import { DesktopWebRuntimeIpcEndpoint } from './modules/ipc-endpoint/index';
import { DesktopWebRuntimeIpcHttp } from './modules/ipc-http/index';
import * as external_node_crypto_ from 'node:crypto';
import * as external_electron_ from 'electron';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';





























const RETRYABLE_HEALTH_TRANSPORT_ERROR_CODES = new Set([
    'ECONNRESET',
    'EPIPE',
    'ECONNABORTED',
    'UND_ERR_SOCKET'
]);
const isRetryableHealthTransportError = (error)=>{
    let current = error;
    for(let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1){
        const code = current.code;
        if (typeof code === 'string' && RETRYABLE_HEALTH_TRANSPORT_ERROR_CODES.has(code)) {
            return true;
        }
        current = current.cause;
    }
    return false;
};
class DesktopWebRuntime {
    get origin() {
        if (!this.ready) {
            return this.teardownOrigin;
        }
        return this.endpoint?.origin;
    }
    async start() {
        if (!this.configuration.application.isPackaged || this.child) {
            return;
        }
        this.diagnostics.beginStartup();
        const generation = ++this.startupGeneration;
        try {
            await this.startPackagedRuntime(generation);
        } catch (error) {
            if (this.startupGeneration !== generation) {
                throw error;
            }
            this.diagnostics.recordStartupFailure(error);
            if (this.child) {
                this.diagnostics.recordLaunchFailure(this.child, error);
                if (this.diagnostics.getStartupSnapshot().webRuntimeAtFailure?.failureReason === 'listening_timeout') {
                    try {
                        this.startupDiagnostics.fail(error);
                    } catch  {
                    // Preserve the original listening deadline before optional evidence collection.
                    }
                    await this.diagnostics.collectStartupDiagnostic(this.child);
                }
            }
            if (this.startupGeneration === generation) {
                this.stop();
            }
            throw error;
        }
    }
    async startPackagedRuntime(generation) {
        const environment = this.nodeAdapter.sei.preferences.environment.value;
        const { buildEnvironment, launchOptions } = this.configuration.current;
        const sceneParentOrigin = launchOptions.localWebOrigin;
        if (sceneParentOrigin !== undefined && !isDesktopSceneParentOrigin(sceneParentOrigin)) {
            throw new Error('The Desktop scene parent requires an exact loopback development origin.');
        }
        if (buildEnvironment === base_RuntimeEnvironment.Production && environment !== buildEnvironment) {
            throw new Error(`Packaged Web runtime targets ${buildEnvironment}, but the active environment is ${environment}.`);
        }
        const endpoint = DESKTOP_WEB_RUNTIME_ENDPOINTS[environment];
        const profile = this.configuration.accountConfig[environment];
        this.diagnostics.enterResource('manifest');
        const manifestEntry = await this.readManifestEntry(this.assets.webRuntimeManifestPath, buildEnvironment, environment);
        const serverPath = this.assets.webRuntimeServerPath(environment);
        const runtimeHostPath = this.assets.webRuntimeHostPath;
        this.diagnostics.enterResource('runtime_server');
        await this.assertServer(serverPath, 'runtime_server');
        this.diagnostics.enterResource('runtime_host');
        await this.assertServer(runtimeHostPath, 'runtime_host');
        // The compiled health route attests this identity independently of the unpacked public copy.
        const buildIdentity = {
            buildEnvironment: manifestEntry.environment,
            buildId: manifestEntry.buildId,
            deepLinkScheme: manifestEntry.deepLinkScheme
        };
        this.endpoint = endpoint;
        this.sceneParentOrigin = sceneParentOrigin;
        this.ready = false;
        this.stopping = false;
        this.teardownOrigin = undefined;
        const processEnvironment = buildDesktopWebRuntimeProcessEnvironment(launchOptions.httpProxy, this.configuration.environment);
        const nonce = (0,external_node_crypto_.randomBytes)(24).toString('base64url');
        const token = (0,external_node_crypto_.randomBytes)(32).toString('base64url');
        this.diagnostics.enterStartupStage('ipc_endpoint');
        const endpointPath = await this.ipcEndpoint.create();
        this.transport.open(endpointPath);
        this.diagnostics.enterStartupStage('fork');
        const child = external_electron_.utilityProcess.fork(runtimeHostPath, [], {
            // Next rebuilds request paths relative to cwd, which must stay on the
            // runtime archive's drive and outside its virtual ASAR directories.
            cwd: this.configuration.resourcesPath,
            env: processEnvironment,
            serviceName: this.diagnostics.serviceName,
            stdio: 'pipe'
        });
        this.child = child;
        this.diagnostics.attach(child, nonce, ()=>external_electron_.app.getAppMetrics());
        child.once('exit', this.handleExit);
        this.configuration.application.prependOnceListener('before-quit', this.handleBeforeQuit);
        const launchMessage = {
            type: 'launch',
            endpointPath,
            environment: buildDesktopWebRuntimeEnvironment(endpoint, profile),
            nonce,
            serverPath,
            surfaceOrigin: endpoint.origin,
            ...sceneParentOrigin ? {
                sceneParentOrigin
            } : {},
            token
        };
        this.diagnostics.enterStartupStage('listening');
        await this.waitUntilListening(child, launchMessage);
        await this.assertReady(endpoint, token, nonce, buildIdentity, generation);
        if (this.stopping || this.child !== child) {
            throw new Error('Packaged Web runtime stopped before becoming ready.');
        }
        this.token = token;
        this.diagnostics.enterStartupStage('surface_protocol');
        this.handleSurfaceProtocol();
        this.diagnostics.enterStartupStage('ready');
        this.ready = true;
        this.diagnostics.markRunning(child);
        console.info(`[desktop] private Web runtime ready for ${endpoint.origin}`);
    }
    stop() {
        this.stopRuntime(false);
    }
    stopRuntime(preserveOrigin) {
        this.configuration.application.removeListener('before-quit', this.handleBeforeQuit);
        this.stopping = true;
        this.teardownOrigin = preserveOrigin && this.ready ? this.endpoint?.origin : undefined;
        this.ready = false;
        this.endpoint = undefined;
        this.transport.close();
        this.token = undefined;
        this.sceneParentOrigin = undefined;
        const child = this.child;
        this.child = undefined;
        if (child) {
            this.diagnostics.stop(child);
            child.removeListener('exit', this.handleExit);
            child.kill();
        }
        this.ipcEndpoint.dispose();
    }
    async assertServer(serverPath, role) {
        let metadata;
        this.diagnostics.recordResourceDiagnostic({
            role,
            operation: 'stat',
            outcome: 'started'
        });
        try {
            metadata = await (0,promises_.stat)(serverPath);
        } catch (error) {
            this.diagnostics.recordResourceDiagnostic({
                role,
                operation: 'stat',
                outcome: 'failed',
                ...desktopWebRuntimeResourceErrorCode(error)
            });
            throw new Error(`Packaged Web runtime is unavailable: ${serverPath}`, {
                cause: error
            });
        }
        if (!metadata.isFile()) {
            this.diagnostics.recordResourceDiagnostic({
                role,
                operation: 'validate',
                outcome: 'failed',
                mismatch: 'not_file'
            });
            throw new Error(`Packaged Web runtime entry is not a file: ${serverPath}`);
        }
        const size = Object.getOwnPropertyDescriptor(metadata, 'size')?.value;
        this.diagnostics.recordResourceDiagnostic({
            role,
            operation: 'stat',
            outcome: 'completed',
            ...typeof size === 'number' && Number.isSafeInteger(size) && size >= 0 ? {
                byteLength: Math.min(1073741824, size)
            } : {}
        });
    }
    async readManifestEntry(manifestPath, buildEnvironment, environment) {
        let manifest;
        let evidence;
        try {
            manifest = await readDesktopWebRuntimeJson(manifestPath, 'manifest', (detail)=>{
                evidence = detail;
                this.diagnostics.recordResourceDiagnostic(detail);
            });
        } catch (error) {
            throw new Error(`Packaged Web runtime manifest is unavailable: ${manifestPath}`, {
                cause: error
            });
        }
        const mismatch = (value)=>{
            this.diagnostics.recordResourceDiagnostic({
                ...evidence,
                role: 'manifest',
                operation: 'validate',
                outcome: 'failed',
                mismatch: value
            });
        };
        if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
            mismatch('root_shape');
            this.diagnostics.recordFailureReason('manifest_mismatch');
            throw new Error('Packaged Web runtime manifest does not match the application build.');
        }
        if (manifest.schemaVersion !== 2 || manifest.defaultEnvironment !== buildEnvironment) {
            mismatch(manifest.schemaVersion !== 2 ? 'schema_version' : 'default_environment');
            this.diagnostics.recordFailureReason('manifest_mismatch');
            throw new Error('Packaged Web runtime manifest does not match the application build.');
        }
        const entry = manifest.runtimes?.[environment];
        const expectedScheme = resolveDesktopDeepLinkScheme(buildEnvironment, this.configuration.current.releaseRegion);
        let invalidEntry;
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
            invalidEntry = 'runtime_missing';
        } else if (entry.environment !== environment) {
            invalidEntry = 'runtime_environment';
        } else if (entry.archive !== `${environment}.asar`) {
            invalidEntry = 'archive_name';
        } else if (entry.deepLinkScheme !== expectedScheme) {
            invalidEntry = 'deep_link_scheme';
        } else if (typeof entry.buildId !== 'string' || entry.buildId.length < 16) {
            invalidEntry = 'build_id';
        }
        if (invalidEntry) {
            mismatch(invalidEntry);
            this.diagnostics.recordFailureReason('manifest_runtime_invalid');
            throw new Error(`Packaged Web runtime manifest does not declare ${environment}.`);
        }
        this.diagnostics.recordResourceDiagnostic({
            ...evidence,
            role: 'manifest',
            operation: 'validate',
            outcome: 'completed'
        });
        return entry;
    }
    async collectHealthDiagnostic(endpoint, token, nonce) {
        const generation = this.startupGeneration;
        const signal = AbortSignal.timeout((/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_DIAGNOSTIC_TIMEOUT_MS */200));
        try {
            const response = await this.transport.fetch(new Request(new URL(DESKTOP_WEB_RUNTIME_HEALTH_DIAGNOSTIC_PATH, endpoint.origin), {
                cache: 'no-store',
                headers: {
                    [DESKTOP_WEB_RUNTIME_AUTH_HEADER]: token,
                    [DESKTOP_WEB_RUNTIME_PROBE_HEADER]: nonce
                },
                signal
            }));
            if (this.startupGeneration !== generation) {
                return;
            }
            if (response.headers.get(DESKTOP_WEB_RUNTIME_PROBE_RESPONSE_HEADER) !== nonce) {
                this.diagnostics.recordHealthDiagnosticCollection('failed');
                return;
            }
            const observation = parseDesktopWebRuntimeHealthObservationHeader(response.headers.get(DESKTOP_WEB_RUNTIME_HEALTH_OBSERVATION_HEADER));
            if (observation) {
                this.diagnostics.recordHealthObservation(observation);
            }
            if (response.status === 204 || response.status === 408) {
                this.diagnostics.recordHealthDiagnosticCollection(response.status === 204 ? 'empty' : 'timed_out');
                return;
            }
            if (response.status !== 200) {
                this.diagnostics.recordHealthDiagnosticCollection('failed');
                return;
            }
            const diagnostic = await readDesktopWebRuntimeHealthDiagnostic(response, signal);
            if (this.startupGeneration !== generation) {
                return;
            }
            if (!diagnostic) {
                this.diagnostics.recordHealthDiagnosticCollection('failed');
                return;
            }
            this.diagnostics.recordCollectedHealthError(diagnostic);
            this.diagnostics.recordHealthDiagnosticCollection('collected');
        } catch  {
            if (this.startupGeneration === generation) {
                this.diagnostics.recordHealthDiagnosticCollection(signal.aborted ? 'timed_out' : 'failed');
            }
        }
    }
    async assertReady(endpoint, token, nonce, expectedBuildIdentity, generation) {
        if (this.startupGeneration !== generation) {
            throw new Error('Packaged Web runtime startup was superseded.');
        }
        this.diagnostics.enterStartupStage('health_response');
        const controller = new AbortController();
        const signal = controller.signal;
        const baseSignal = AbortSignal.timeout((/* inlined export .DESKTOP_WEB_RUNTIME_START_TIMEOUT_MS */45000));
        let extensionSignal;
        let onExtensionAbort;
        const onBaseAbort = ()=>{
            if (signal.aborted) {
                return;
            }
            const canExtend = this.startupGeneration === generation && !this.stopping && this.child !== undefined && this.diagnostics.hasStartupProgress();
            if (!canExtend) {
                controller.abort(baseSignal.reason);
                return;
            }
            extensionSignal = AbortSignal.timeout((/* inlined export .DESKTOP_WEB_RUNTIME_PROGRESS_EXTENSION_MS */30000));
            onExtensionAbort = ()=>{
                if (!signal.aborted) {
                    controller.abort(extensionSignal?.reason ?? baseSignal.reason);
                }
            };
            if (extensionSignal.aborted) {
                onExtensionAbort();
            } else {
                extensionSignal.addEventListener('abort', onExtensionAbort, {
                    once: true
                });
            }
        };
        if (baseSignal.aborted) {
            onBaseAbort();
        } else {
            baseSignal.addEventListener('abort', onBaseAbort, {
                once: true
            });
        }
        let response;
        try {
            for(let attempt = 0; attempt < 2; attempt += 1){
                try {
                    response = await this.transport.fetch(new Request(new URL(DESKTOP_WEB_RUNTIME_HEALTH_PATH, endpoint.origin), {
                        cache: 'no-store',
                        headers: {
                            [DESKTOP_WEB_RUNTIME_AUTH_HEADER]: token,
                            [DESKTOP_WEB_RUNTIME_PROBE_HEADER]: nonce
                        },
                        signal
                    }));
                    break;
                } catch (error) {
                    const canRetry = attempt === 0 && !signal.aborted && this.startupGeneration === generation && !this.stopping && this.child !== undefined && isRetryableHealthTransportError(error);
                    if (!canRetry) {
                        throw error;
                    }
                    await new Promise((resolve)=>{
                        setTimeout(resolve, (/* inlined export .DESKTOP_WEB_RUNTIME_HEALTH_RETRY_DELAY_MS */250));
                    });
                    if (signal.aborted || this.startupGeneration !== generation || this.stopping || !this.child) {
                        throw error;
                    }
                }
            }
        } catch (error) {
            if (this.startupGeneration !== generation) {
                throw error;
            }
            this.diagnostics.recordFailureReason(signal.aborted ? 'health_timeout' : 'health_request_failed');
            if (signal.aborted) {
                this.diagnostics.recordStartupFailure(error);
                this.diagnostics.allowHealthDiagnosticPush();
                try {
                    this.startupDiagnostics.fail(error);
                } catch  {
                // The primary health deadline remains the original launch failure.
                }
                await this.collectHealthDiagnostic(endpoint, token, nonce);
            }
            throw error;
        } finally{
            baseSignal.removeEventListener('abort', onBaseAbort);
            if (extensionSignal && onExtensionAbort) {
                extensionSignal.removeEventListener('abort', onExtensionAbort);
            }
        }
        if (this.startupGeneration !== generation) {
            throw new Error('Packaged Web runtime startup was superseded.');
        }
        this.diagnostics.recordHealthResponse(response.status);
        if (!response.ok) {
            const error = new Error(`Packaged Web runtime health check returned HTTP ${response.status}.`);
            const canCollect = response.status >= 500 && response.headers.get(DESKTOP_WEB_RUNTIME_PROBE_RESPONSE_HEADER) === nonce;
            if (canCollect) {
                const healthError = parseDesktopWebRuntimeHealthErrorHeader(response.headers.get(DESKTOP_WEB_RUNTIME_HEALTH_ERROR_HEADER));
                if (healthError) {
                    this.diagnostics.recordHealthError(healthError);
                }
            }
            this.diagnostics.recordFailureReason('health_http_error');
            this.diagnostics.recordStartupFailure(error);
            try {
                this.startupDiagnostics.fail(error);
            } catch  {
            // Optional diagnostics must preserve the original HTTP health failure.
            }
            if (canCollect) {
                this.diagnostics.allowHealthDiagnosticPush();
                await this.collectHealthDiagnostic(endpoint, token, nonce);
            }
            throw error;
        }
        this.diagnostics.enterStartupStage('process_proof');
        if (response.headers.get(DESKTOP_WEB_RUNTIME_PROBE_RESPONSE_HEADER) !== nonce) {
            this.diagnostics.recordFailureReason('process_proof_mismatch');
            throw new Error('Packaged Web runtime did not return the expected process proof.');
        }
        this.diagnostics.enterStartupStage('health_body');
        let buildInfo;
        try {
            buildInfo = await response.json();
        } catch (error) {
            if (this.startupGeneration !== generation) {
                throw error;
            }
            this.diagnostics.recordFailureReason('health_body_failed');
            throw error;
        }
        if (this.startupGeneration !== generation) {
            throw new Error('Packaged Web runtime startup was superseded.');
        }
        this.diagnostics.enterStartupStage('build_identity');
        const expectedAppEnvironment = endpoint.environment === 'prod' ? 'production' : 'preview';
        const reportedAppEnvironment = buildInfo.appEnv ?? buildInfo.vercelEnv;
        if (reportedAppEnvironment !== expectedAppEnvironment) {
            this.diagnostics.recordFailureReason('environment_mismatch');
            throw new Error(`Packaged Web runtime reported ${String(reportedAppEnvironment)}, expected ${expectedAppEnvironment}.`);
        }
        if (buildInfo.desktopRuntimeBuildEnvironment !== expectedBuildIdentity.buildEnvironment) {
            this.diagnostics.recordFailureReason('build_environment_mismatch');
            throw new Error(`Packaged Web runtime reported build environment ${String(buildInfo.desktopRuntimeBuildEnvironment)}, expected ${expectedBuildIdentity.buildEnvironment}.`);
        }
        if (buildInfo.desktopRuntimeBuildId !== expectedBuildIdentity.buildId) {
            this.diagnostics.recordBuildIdentity(expectedBuildIdentity.buildId, buildInfo.desktopRuntimeBuildId);
            this.diagnostics.recordFailureReason('build_id_mismatch');
            throw new Error('Packaged Web runtime reported an unexpected build ID.');
        }
        if (buildInfo.desktopRuntimeDeepLinkScheme !== expectedBuildIdentity.deepLinkScheme) {
            this.diagnostics.recordFailureReason('deep_link_scheme_mismatch');
            throw new Error('Packaged Web runtime reported an unexpected deep-link scheme.');
        }
    }
    handleSurfaceProtocol() {
        // Keep the guard for the session lifetime so delayed renderer teardown cannot fall back to TCP.
        if (this.protocolHandled) {
            return;
        }
        const browserProtocol = external_electron_.session.defaultSession.protocol;
        if (browserProtocol.isProtocolHandled('http')) {
            this.diagnostics.recordFailureReason('surface_protocol_conflict');
            throw new Error('The HTTP protocol already has a handler in the Desktop browser session.');
        }
        browserProtocol.handle('http', this.handleProtocolRequest);
        if (this.configuration.localMode.enabled) {
            if (browserProtocol.isProtocolHandled('https')) throw new Error('The local Desktop HTTPS adapter already has a handler.');
            browserProtocol.handle('https', async request=>{
                const local = await this.forwardLocalApi(request);
                if (local) return local;
                const headers = new Headers(request.headers);
                for (const name of [...headers.keys()]) {
                    if (name === 'authorization' || name === 'cookie' || name.startsWith('x-today-desktop-')) headers.delete(name);
                }
                return await external_electron_.net.fetch(request, { bypassCustomProtocolHandlers: true, credentials: 'omit', redirect: 'manual', headers });
            });
        }
        this.protocolHandled = true;
    }
    async forwardLocalApi(request) {
        const local = this.configuration.localMode;
        if (!local.enabled) return undefined;
        const logicalOrigin = this.endpoint?.origin ?? this.teardownOrigin ?? DESKTOP_WEB_RUNTIME_ENDPOINTS[base_RuntimeEnvironment.Production].origin;
        const legacyApiOrigins = [...new Set([
            ...Object.values(cloudAccountProfiles).map(profile=>new URL(profile.apiBaseUrl).origin),
            // Verified destinations of the shipped /api/cloud and /api/cloud-cn rewrites.
            'https://api.todayai.cn'
        ])];
        if (!resolveLocalApiTarget(request.url, local, logicalOrigin, legacyApiOrigins)) return undefined;
        if (!this.ready || !this.endpoint) return new Response('The local Desktop API adapter is unavailable.', { status: 503 });
        return await forwardLocalApiRequest(request, {
            local, logicalOrigin, legacyApiOrigins,
            account: this.nodeAdapter.sei.account,
            appVersion: this.configuration.application.getVersion(),
            clientPlatform: this.nodeAdapter.sei.account.runtimeSnapshot.clientPlatform,
            language: await this.requestLanguage.get(),
            trafficLane: this.nodeAdapter.sei.preferences.trafficLane.value
        });
    }
    async forwardRuntimeRequest(request, token) {
        const requestUrl = new URL(request.url);
        const headers = new Headers(request.headers);
        headers.delete(DESKTOP_WEB_RUNTIME_PROBE_HEADER);
        for (const header of FILE_PREVIEW_PRIVATE_REQUEST_HEADERS){
            headers.delete(header);
        }
        headers.set('X-App-Version', this.configuration.application.getVersion());
        headers.set('X-Client-Platform', this.nodeAdapter.sei.account.runtimeSnapshot.clientPlatform);
        headers.set('Accept-Language', await this.requestLanguage.get());
        await this.cookies.prepareRequestHeaders(request, headers);
        // Carry only the Node-owned lane and restore it after runtime authentication.
        headers.delete('x-traffic-lane');
        headers.delete(DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER);
        const trafficLane = this.nodeAdapter.sei.preferences.trafficLane.value;
        if (trafficLane) {
            headers.set(DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER, trafficLane);
        }
        headers.set(DESKTOP_WEB_RUNTIME_AUTH_HEADER, token);
        headers.set('x-forwarded-host', requestUrl.host);
        headers.set('x-forwarded-proto', requestUrl.protocol.slice(0, -1));
        headers.set('x-forwarded-port', '80');
        const requestInit = {
            headers,
            method: request.method,
            redirect: 'manual',
            signal: request.signal
        };
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            requestInit.body = request.body;
            requestInit.duplex = 'half';
        }
        const response = await this.transport.fetch(new Request(request.url, requestInit));
        const processedResponse = await this.cookies.processResponse(request, response);
        return processedResponse;
    }
    async forwardDevelopmentRequest(request) {
        const headers = new Headers(request.headers);
        for (const header of FILE_PREVIEW_PRIVATE_REQUEST_HEADERS){
            headers.delete(header);
        }
        headers.set('X-App-Version', this.configuration.application.getVersion());
        headers.set('X-Client-Platform', this.nodeAdapter.sei.account.runtimeSnapshot.clientPlatform);
        headers.set('Accept-Language', await this.requestLanguage.get());
        await this.cookies.prepareRequestHeaders(request, headers);
        // This target retains its exact HMR origin; only the proven origin written by
        // CookieBridge may become a public Origin. Private Runtime markers never reach it.
        const logicalOrigin = headers.get(DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER);
        if (logicalOrigin) {
            headers.set('origin', logicalOrigin);
        }
        headers.delete(DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER);
        headers.delete(DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER);
        headers.delete(DESKTOP_WEB_RUNTIME_AUTH_HEADER);
        headers.delete(DESKTOP_WEB_RUNTIME_PROBE_HEADER);
        headers.delete('x-traffic-lane');
        const trafficLane = this.nodeAdapter.sei.preferences.trafficLane.value;
        if (trafficLane) {
            headers.set('x-traffic-lane', trafficLane);
        }
        const response = await external_electron_.net.fetch(request, {
            bypassCustomProtocolHandlers: true,
            credentials: 'omit',
            headers,
            redirect: 'manual'
        });
        return await this.cookies.processResponse(request, response);
    }
    async waitUntilListening(child, launchMessage) {
        return new Promise((resolvePromise, reject)=>{
            const timeout = setTimeout(()=>{
                this.diagnostics.recordFailureReason('listening_timeout');
                cleanup();
                reject(new Error('Packaged Web runtime did not report a listening endpoint in time.'));
            }, (/* inlined export .DESKTOP_WEB_RUNTIME_START_TIMEOUT_MS */45000));
            const cleanup = ()=>{
                clearTimeout(timeout);
                child.removeListener('exit', handleEarlyExit);
                child.removeListener('message', handleMessage);
            };
            const handleEarlyExit = (code)=>{
                this.diagnostics.recordFailureReason('listening_exit');
                cleanup();
                reject(new Error(`Packaged Web runtime exited before listening with code ${code}.`));
            };
            const handleMessage = (message)=>{
                if (!message || typeof message !== 'object') {
                    return;
                }
                const candidate = message;
                if (candidate.type !== 'listening') {
                    return;
                }
                if (candidate.nonce !== launchMessage.nonce || candidate.endpointPath !== launchMessage.endpointPath) {
                    this.diagnostics.recordRejectedListeningProof();
                    return;
                }
                cleanup();
                resolvePromise();
            };
            child.once('exit', handleEarlyExit);
            child.on('message', handleMessage);
            try {
                child.postMessage(launchMessage);
            } catch (error) {
                this.diagnostics.recordFailureReason('launch_message_failed');
                cleanup();
                reject(error);
            }
        });
    }
    constructor(){
        this.protocolHandled = false;
        this.ready = false;
        this.stopping = false;
        this.startupGeneration = 0;
        this.handleExit = (code)=>{
            const wasReady = this.ready;
            const wasStopping = this.stopping;
            this.teardownOrigin = wasReady ? this.endpoint?.origin : undefined;
            this.child = undefined;
            this.transport.close();
            this.endpoint = undefined;
            this.ready = false;
            this.token = undefined;
            this.ipcEndpoint.dispose();
            if (!wasStopping && wasReady) {
                console.error(`[desktop] local Web runtime exited unexpectedly with code ${code}`);
            // Keep the native shell and updater alive. The registered local protocol fails
            // closed with 503 until restart; it must never fall through to a remote Web app.
            }
        };
        this.handleBeforeQuit = ()=>{
            // The platform host can delay final quit while it disconnects an active device. Stop the Utility
            // Process on the first request, but preserve the verified origin for pending WebContents teardown.
            this.stopRuntime(true);
        };
        this.handleProtocolRequest = async (request)=>{
            const endpoint = this.endpoint;
            const token = this.token;
            const requestUrl = new URL(request.url);
            if (this.configuration.localMode.enabled) {
                if (this.ready && endpoint) {
                    const page = await localLoginResponse(request, {
                        enabled: true, origin: endpoint.origin,
                        directory: join(this.configuration.application.getAppPath(), 'dist', 'pages', 'local-login')
                    });
                    if (page) return page;
                }
                const localApi = await this.forwardLocalApi(request);
                if (localApi) return localApi;
            }
            if (this.ready && requestUrl.origin === this.sceneParentOrigin) {
                const systemPreview = await this.systemFilePreview.fetch(request, async (fileRequest)=>await this.fileCache.fetch(fileRequest, async ()=>await this.forwardDevelopmentRequest(fileRequest)));
                if (systemPreview) {
                    return systemPreview;
                }
                return await this.fileCache.fetch(request, async ()=>await this.forwardDevelopmentRequest(request));
            }
            if (!endpoint || !token || requestUrl.origin !== endpoint.origin) {
                if (Object.values(DESKTOP_WEB_RUNTIME_ENDPOINTS).some(({ origin })=>origin === requestUrl.origin)) {
                    return new Response('The packaged Web runtime is unavailable.', {
                        headers: {
                            'cache-control': 'no-store'
                        },
                        status: 503
                    });
                }
                // The global HTTP handler cannot recover the renderer's original credentials mode.
                // Keep non-product HTTP passthrough credentialless instead of accidentally turning
                // an `omit` request into an ambient default-Session request. HTTPS bypasses this handler.
                const headers = new Headers(request.headers);
                headers.delete('cookie');
                headers.delete('authorization');
                headers.delete(DESKTOP_WEB_RUNTIME_AUTH_HEADER);
                headers.delete(DESKTOP_WEB_RUNTIME_PROBE_HEADER);
                headers.delete(DESKTOP_WEB_RUNTIME_LOGICAL_ORIGIN_HEADER);
                headers.delete(DESKTOP_WEB_RUNTIME_TRAFFIC_LANE_HEADER);
                const response = await external_electron_.net.fetch(request, {
                    bypassCustomProtocolHandlers: true,
                    credentials: 'omit',
                    headers
                });
                return this.cookies.stripResponseCookies(response);
            }
            const systemPreview = await this.systemFilePreview.fetch(request, async (fileRequest)=>await this.fileCache.fetch(fileRequest, async ()=>await this.forwardRuntimeRequest(fileRequest, token)));
            if (systemPreview) {
                return systemPreview;
            }
            return await this.fileCache.fetch(request, async ()=>await this.forwardRuntimeRequest(request, token));
        };
    }
}
__decorate([
    inject(ClientNodeAdapter),
    __metadata("design:type", typeof ClientNodeAdapter === "undefined" ? Object : ClientNodeAdapter)
], DesktopWebRuntime.prototype, "nodeAdapter", void 0);
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], DesktopWebRuntime.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopWebRuntime.prototype, "configuration", void 0);
__decorate([
    inject(DesktopRequestLanguage),
    __metadata("design:type", typeof DesktopRequestLanguage === "undefined" ? Object : DesktopRequestLanguage)
], DesktopWebRuntime.prototype, "requestLanguage", void 0);
__decorate([
    inject(DesktopWebRuntimeCookieBridge),
    __metadata("design:type", typeof DesktopWebRuntimeCookieBridge === "undefined" ? Object : DesktopWebRuntimeCookieBridge)
], DesktopWebRuntime.prototype, "cookies", void 0);
__decorate([
    inject(DesktopFileCache),
    __metadata("design:type", typeof DesktopFileCache === "undefined" ? Object : DesktopFileCache)
], DesktopWebRuntime.prototype, "fileCache", void 0);
__decorate([
    inject(DesktopSystemFilePreview),
    __metadata("design:type", typeof DesktopSystemFilePreview === "undefined" ? Object : DesktopSystemFilePreview)
], DesktopWebRuntime.prototype, "systemFilePreview", void 0);
__decorate([
    inject(DesktopWebRuntimeDiagnostics),
    __metadata("design:type", typeof DesktopWebRuntimeDiagnostics === "undefined" ? Object : DesktopWebRuntimeDiagnostics)
], DesktopWebRuntime.prototype, "diagnostics", void 0);
__decorate([
    inject(DesktopStartupDiagnostics),
    __metadata("design:type", typeof DesktopStartupDiagnostics === "undefined" ? Object : DesktopStartupDiagnostics)
], DesktopWebRuntime.prototype, "startupDiagnostics", void 0);
__decorate([
    inject(DesktopWebRuntimeIpcEndpoint),
    __metadata("design:type", typeof DesktopWebRuntimeIpcEndpoint === "undefined" ? Object : DesktopWebRuntimeIpcEndpoint)
], DesktopWebRuntime.prototype, "ipcEndpoint", void 0);
__decorate([
    inject(DesktopWebRuntimeIpcHttp),
    __metadata("design:type", typeof DesktopWebRuntimeIpcHttp === "undefined" ? Object : DesktopWebRuntimeIpcHttp)
], DesktopWebRuntime.prototype, "transport", void 0);
DesktopWebRuntime = __decorate([
    injectable()
], DesktopWebRuntime);

;

export { RETRYABLE_HEALTH_TRANSPORT_ERROR_CODES, isRetryableHealthTransportError, DesktopWebRuntime };
