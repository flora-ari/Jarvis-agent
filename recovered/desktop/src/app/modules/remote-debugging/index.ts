import { ContextedError } from '../../../../packages/utils/src/error';
import { REMOTE_DEBUGGING_HOST } from './modules/bridge/consts';
import { DesktopConfiguration } from '../configuration/index';
import { DevToolsActivePort } from './modules/active-port/index';
import { RemoteDebuggingBridge } from './modules/bridge/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class DesktopRemoteDebugging {
    prepare() {
        if (this.inspectPort) {
            return;
        }
        const { inspectable, inspectPort } = this.configuration.current.launchOptions;
        if (!inspectable) {
            return;
        }
        if (!inspectPort) {
            throw new ContextedError('Inspectable desktop startup requires a configured inspector port.', {
                startupPhase: 'remote_debugging_bridge_listen'
            });
        }
        this.activePort.prepare();
        this.inspectPort = inspectPort;
    }
    async start() {
        if (!this.configuration.current.launchOptions.inspectable) {
            return;
        }
        if (!this.inspectPort) {
            throw new ContextedError('Remote debugging must be prepared before Electron is ready.', {
                startupPhase: 'remote_debugging_active_port'
            });
        }
        if (!this.startPromise) {
            this.startPromise = this.startBridge(this.inspectPort);
        }
        await this.startPromise;
    }
    async startBridge(inspectPort) {
        const targetPort = await this.activePort.waitForPort();
        await this.bridge.start({
            onError: this.handleBridgeError,
            port: inspectPort,
            targetPort
        });
        this.configuration.application.once('will-quit', this.handleWillQuit);
        console.warn(`[desktop] unauthenticated remote debugging exposed on ${REMOTE_DEBUGGING_HOST}:${inspectPort}`);
    }
    constructor(){
        this.close = async ()=>{
            this.configuration.application.removeListener('will-quit', this.handleWillQuit);
            try {
                await this.bridge.close();
            } finally{
                this.startPromise = undefined;
            }
        };
        this.handleBridgeError = (error)=>{
            queueMicrotask(()=>{
                throw error;
            });
        };
        this.handleWillQuit = ()=>{
            this.close().catch((error)=>{
                console.error('[desktop] failed to close remote debugging bridge', error);
            });
        };
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopRemoteDebugging.prototype, "configuration", void 0);
__decorate([
    inject(DevToolsActivePort),
    __metadata("design:type", typeof DevToolsActivePort === "undefined" ? Object : DevToolsActivePort)
], DesktopRemoteDebugging.prototype, "activePort", void 0);
__decorate([
    inject(RemoteDebuggingBridge),
    __metadata("design:type", typeof RemoteDebuggingBridge === "undefined" ? Object : RemoteDebuggingBridge)
], DesktopRemoteDebugging.prototype, "bridge", void 0);
DesktopRemoteDebugging = __decorate([
    injectable()
], DesktopRemoteDebugging);

;

export { DesktopRemoteDebugging };
