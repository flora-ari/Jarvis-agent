import { isMemorySampleRequest } from '../../../../../../../modules/memory-diagnostics/protocol';
import { isMemoryBytes } from '../../../../../../../modules/memory-diagnostics/protocol';
import { DESKTOP_WEB_RUNTIME_HOST_PARENT_PORT } from '../../consts';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class DesktopWebRuntimeHostMemoryDiagnostics {
    start(nonce) {
        this.dispose();
        this.nonce = nonce;
        this.parentPort.once('message', this.handleMessage);
    }
    dispose() {
        if (this.nonce === undefined) {
            return;
        }
        this.nonce = undefined;
        this.parentPort.removeListener('message', this.handleMessage);
    }
    constructor(){
        this.creationTime = Math.floor(Date.now() - process.uptime() * 1000);
        this.handleMessage = ({ data })=>{
            const nonce = this.nonce;
            if (!nonce) {
                return;
            }
            this.parentPort.once('message', this.handleMessage);
            if (typeof data !== 'object' || data === null || Array.isArray(data) || Object.keys(data).length !== 3 || !('type' in data) || data.type !== 'memory-sample' || !('nonce' in data) || data.nonce !== nonce || !('request' in data) || !isMemorySampleRequest(data.request)) {
                return;
            }
            const response = {
                ...data.request,
                pid: process.pid,
                sampledAt: Date.now(),
                creationTime: this.creationTime,
                status: 'unavailable'
            };
            try {
                const memory = process.memoryUsage();
                const metrics = {
                    rssBytes: memory.rss,
                    heapUsedBytes: memory.heapUsed,
                    heapTotalBytes: memory.heapTotal,
                    externalBytes: memory.external,
                    arrayBuffersBytes: memory.arrayBuffers
                };
                if (Object.values(metrics).every(isMemoryBytes)) {
                    this.parentPort.postMessage({
                        type: 'memory-sample-result',
                        nonce,
                        response: {
                            ...response,
                            status: 'ok',
                            metrics
                        }
                    });
                    return;
                }
            } catch  {
            // A failed sample must never change the UtilityProcess lifecycle.
            }
            try {
                this.parentPort.postMessage({
                    type: 'memory-sample-result',
                    nonce,
                    response
                });
            } catch  {
            // Main reports a bounded timeout if the parent port was closed.
            }
        };
    }
}
__decorate([
    inject(DESKTOP_WEB_RUNTIME_HOST_PARENT_PORT),
    __metadata("design:type", typeof DesktopWebRuntimeHostParentPort === "undefined" ? Object : DesktopWebRuntimeHostParentPort)
], DesktopWebRuntimeHostMemoryDiagnostics.prototype, "parentPort", void 0);
DesktopWebRuntimeHostMemoryDiagnostics = __decorate([
    injectable()
], DesktopWebRuntimeHostMemoryDiagnostics);

;

export { DesktopWebRuntimeHostMemoryDiagnostics };
