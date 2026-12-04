import { MemoryDiagnostics } from './modules/memory/index';
import { NodeConsoleDiagnostics } from './modules/node-console/index';
import { NodeNetworkDiagnostics } from './modules/node-network/index';
import { NodeProcessOutputDiagnostics } from './modules/process-output/index';
import { WebConsoleDiagnostics } from './modules/web-console/index';
import { WebNetworkDiagnostics } from './modules/web-network/index';
import { WebRuntimeDiagnostics } from './modules/web-runtime/index';
import { RuntimeDiagnosticRecorder } from './modules/recorder/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class RuntimeDiagnostics {
    hasPendingIssues() {
        return this.recorder.hasPendingIssues();
    }
    flushIssues() {
        return this.recorder.flushIssues();
    }
    observeLogEvent(id, payload) {
        try {
            this.memory.observeLogEvent(id, payload);
        } catch  {
        // Diagnostic observation must never interrupt log delivery.
        }
    }
    start() {
        if (this.started) {
            return;
        }
        this.started = true;
        const activeSources = [];
        this.activeSources = activeSources;
        for (const source of this.sources){
            try {
                source.start();
                activeSources.push(source);
            } catch  {
                try {
                    source.dispose();
                } catch  {
                // One unavailable source must not disable the remaining diagnostics.
                }
            }
        }
    }
    dispose() {
        if (!this.started) {
            return;
        }
        this.started = false;
        for (const source of [
            ...this.activeSources
        ].reverse()){
            try {
                source.dispose();
            } catch  {
            // Runtime diagnostic cleanup must not prevent File logs from flushing.
            }
        }
        this.activeSources = [];
    }
    get sources() {
        return [
            this.nodeProcessOutput,
            this.nodeConsole,
            this.nodeNetwork,
            this.webConsole,
            this.webNetwork,
            this.webRuntime,
            this.memory
        ];
    }
    constructor(){
        this.activeSources = [];
        this.started = false;
    }
}
__decorate([
    inject(MemoryDiagnostics),
    __metadata("design:type", typeof MemoryDiagnostics === "undefined" ? Object : MemoryDiagnostics)
], RuntimeDiagnostics.prototype, "memory", void 0);
__decorate([
    inject(NodeConsoleDiagnostics),
    __metadata("design:type", typeof NodeConsoleDiagnostics === "undefined" ? Object : NodeConsoleDiagnostics)
], RuntimeDiagnostics.prototype, "nodeConsole", void 0);
__decorate([
    inject(NodeNetworkDiagnostics),
    __metadata("design:type", typeof NodeNetworkDiagnostics === "undefined" ? Object : NodeNetworkDiagnostics)
], RuntimeDiagnostics.prototype, "nodeNetwork", void 0);
__decorate([
    inject(NodeProcessOutputDiagnostics),
    __metadata("design:type", typeof NodeProcessOutputDiagnostics === "undefined" ? Object : NodeProcessOutputDiagnostics)
], RuntimeDiagnostics.prototype, "nodeProcessOutput", void 0);
__decorate([
    inject(WebConsoleDiagnostics),
    __metadata("design:type", typeof WebConsoleDiagnostics === "undefined" ? Object : WebConsoleDiagnostics)
], RuntimeDiagnostics.prototype, "webConsole", void 0);
__decorate([
    inject(WebNetworkDiagnostics),
    __metadata("design:type", typeof WebNetworkDiagnostics === "undefined" ? Object : WebNetworkDiagnostics)
], RuntimeDiagnostics.prototype, "webNetwork", void 0);
__decorate([
    inject(WebRuntimeDiagnostics),
    __metadata("design:type", typeof WebRuntimeDiagnostics === "undefined" ? Object : WebRuntimeDiagnostics)
], RuntimeDiagnostics.prototype, "webRuntime", void 0);
__decorate([
    inject(RuntimeDiagnosticRecorder),
    __metadata("design:type", typeof RuntimeDiagnosticRecorder === "undefined" ? Object : RuntimeDiagnosticRecorder)
], RuntimeDiagnostics.prototype, "recorder", void 0);
RuntimeDiagnostics = __decorate([
    injectable()
], RuntimeDiagnostics);

;

export { RuntimeDiagnostics };
