import { NATIVE_EVIDENCE_ENTRY_NAME } from './consts';
import { NATIVE_EVIDENCE_SERVICE_NAME } from './consts';
import { DesktopConfiguration } from '../../../../../../modules/configuration/index';
import * as external_electron_ from 'electron';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';









class WindowsLaunchEvidenceProcess {
    async collect(request) {
        if (WindowsLaunchEvidenceProcess.running) {
            return {
                state: 'unavailable',
                failure: {
                    reason: 'busy'
                }
            };
        }
        const admission = {};
        WindowsLaunchEvidenceProcess.running = admission;
        return new Promise((resolve)=>{
            const application = this.configuration.application;
            let child;
            let settled = false;
            let requested = false;
            let deadline;
            const release = ()=>{
                application.removeListener('before-quit', handleQuit);
                if (WindowsLaunchEvidenceProcess.running === admission) {
                    WindowsLaunchEvidenceProcess.running = undefined;
                }
            };
            const finish = (result)=>{
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(deadline);
                application.removeListener('ready', start);
                if (child) {
                    try {
                        child.kill();
                    } catch  {
                    // Admission stays closed until actual exit; never accumulate stuck children.
                    }
                } else {
                    release();
                }
                resolve(result);
            };
            const handleQuit = ()=>{
                finish({
                    state: 'unavailable',
                    failure: {
                        reason: 'interrupted'
                    }
                });
                try {
                    child?.kill();
                } catch  {
                // Optional diagnostics never delay quitting or request additional privileges.
                }
            };
            const start = ()=>{
                if (settled) {
                    return;
                }
                try {
                    child = external_electron_.utilityProcess.fork((0,external_node_path_.join)(application.getAppPath(), 'dist', 'app', NATIVE_EVIDENCE_ENTRY_NAME), [], {
                        execArgv: [],
                        env: {
                            ...process.env,
                            NODE_OPTIONS: '',
                            ELECTRON_RUN_AS_NODE: ''
                        },
                        serviceName: NATIVE_EVIDENCE_SERVICE_NAME,
                        stdio: 'ignore'
                    });
                    child.once('exit', (exitCode)=>{
                        release();
                        finish({
                            state: 'unavailable',
                            failure: {
                                reason: 'child_exited',
                                exitCode
                            }
                        });
                    });
                    child.once('error', ()=>{
                    // Electron guarantees an exit event after this fatal error. Let it
                    // preserve the original OS exit code; do not read the private report
                    // or replace that exit with kill(). The existing deadline still applies.
                    });
                    child.on('message', (value)=>{
                        if (settled) {
                            return;
                        }
                        try {
                            if (value === 'ready' && !requested) {
                                requested = true;
                                try {
                                    child?.postMessage({
                                        ...request,
                                        launchParentPid: process.pid
                                    });
                                } catch  {
                                    finish({
                                        state: 'unavailable',
                                        failure: {
                                            reason: 'child_start_failed'
                                        }
                                    });
                                }
                                return;
                            }
                            if (!requested) {
                                finish({
                                    state: 'unavailable',
                                    failure: {
                                        reason: 'invalid_result'
                                    }
                                });
                                return;
                            }
                            if (value === null) {
                                finish({
                                    state: 'unavailable',
                                    failure: {
                                        reason: 'binding_unavailable'
                                    }
                                });
                                return;
                            }
                            if (typeof value !== 'string' || Buffer.byteLength(value, 'utf8') > (/* inlined export .NATIVE_EVIDENCE_MAX_BYTES */24576)) {
                                finish({
                                    state: 'unavailable',
                                    failure: {
                                        reason: 'invalid_result'
                                    }
                                });
                                return;
                            }
                            const evidence = JSON.parse(value);
                            if (!evidence || typeof evidence !== 'object' || !('version' in evidence) || evidence.version !== 1) {
                                finish({
                                    state: 'unavailable',
                                    failure: {
                                        reason: 'invalid_result'
                                    }
                                });
                                return;
                            }
                            finish({
                                state: 'completed',
                                evidence
                            });
                        } catch  {
                            finish({
                                state: 'unavailable',
                                failure: {
                                    reason: 'invalid_result'
                                }
                            });
                        }
                    });
                } catch  {
                    finish({
                        state: 'unavailable',
                        failure: {
                            reason: 'child_start_failed'
                        }
                    });
                }
            };
            // Host fallback can happen before app.ready. Waiting is background work,
            // included in the same deadline, and never extends the Host launch promise.
            deadline = setTimeout(()=>finish({
                    state: 'timed_out',
                    failure: {
                        reason: child ? 'timed_out' : 'not_ready'
                    }
                }), (/* inlined export .NATIVE_EVIDENCE_TIMEOUT_MS */5000));
            deadline.unref();
            application.once('before-quit', handleQuit);
            if (application.isReady()) {
                start();
            } else {
                application.once('ready', start);
            }
        });
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], WindowsLaunchEvidenceProcess.prototype, "configuration", void 0);
WindowsLaunchEvidenceProcess = __decorate([
    injectable()
], WindowsLaunchEvidenceProcess);

;

export { WindowsLaunchEvidenceProcess };
