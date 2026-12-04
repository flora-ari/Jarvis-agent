import { base_LogLevel } from '../../../../../../../../packages/platform-interface/contract/base';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';





const LAUNCH_ATTEMPT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
class ShellIconDiagnostics {
    attachLogs(logs, attemptId) {
        this.logs = logs;
        this.attemptId = typeof attemptId === 'string' && LAUNCH_ATTEMPT_ID.test(attemptId) ? attemptId : undefined;
        for (const diagnostic of this.pending.values()){
            this.send(diagnostic);
        }
        this.pending.clear();
    }
    record(diagnostic) {
        if (this.reported.has(diagnostic.resource_role)) {
            return;
        }
        this.reported.add(diagnostic.resource_role);
        if (!this.logs) {
            this.pending.set(diagnostic.resource_role, diagnostic);
            return;
        }
        this.send(diagnostic);
    }
    async send(diagnostic) {
        try {
            await this.logs?.pushAnonymous({
                id: 'desktop_shell_icon_recovery',
                level: base_LogLevel.Error,
                issue: true,
                payload: {
                    ...diagnostic,
                    ...this.attemptId === undefined ? {} : {
                        launch_attempt_id: this.attemptId
                    }
                }
            });
        } catch  {
        // Console, File, or Sentry failures cannot interrupt the Shell open boundary.
        }
    }
    constructor(){
        this.reported = new Set();
        this.pending = new Map();
    }
}
ShellIconDiagnostics = __decorate([
    injectable()
], ShellIconDiagnostics);

;

export { LAUNCH_ATTEMPT_ID, ShellIconDiagnostics };
