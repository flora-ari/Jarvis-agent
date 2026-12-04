import * as external_node_child_process_namespaceObject from 'node:child_process';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';






class NotificationAgentProcessError extends Error {
    constructor(code){
        super(`Notification agent process ${code}`), this.code = code;
        this.name = 'NotificationAgentProcessError';
    }
}
class NotificationAgentProcess {
    run(executablePath, args, options = {}) {
        if (Buffer.byteLength(options.input ?? '', 'utf8') > (/* inlined export .NOTIFICATION_DEMO_MAX_INPUT_BYTES */270336)) {
            return Promise.reject(new NotificationAgentProcessError('inputTooLarge'));
        }
        return new Promise((resolve, reject)=>{
            let inputFailed = false;
            const child = (0,external_node_child_process_namespaceObject.execFile)(executablePath, [
                ...args
            ], {
                encoding: 'utf8',
                timeout: options.timeoutMs ?? (/* inlined export .NOTIFICATION_AGENT_TIMEOUT_MS */8000),
                killSignal: 'SIGKILL',
                maxBuffer: (/* inlined export .NOTIFICATION_AGENT_MAX_OUTPUT_BYTES */65536)
            }, (error, stdout)=>{
                if (!error && !inputFailed) {
                    resolve({
                        exitCode: 0,
                        stdout
                    });
                    return;
                }
                // 代理失败时先输出 JSON 再以非零退出；这不是启动失败，stdout 仍可信。
                // 只有连进程都没起来（ENOENT / EACCES，`code` 是字符串）或被超时
                // SIGKILL 掉的（带 `signal`）才当作错误。
                if (inputFailed || !error || typeof error.code !== 'number' || error.signal) {
                    reject(new NotificationAgentProcessError('disconnected'));
                    return;
                }
                resolve({
                    exitCode: error.code,
                    stdout
                });
            });
            child.stdin?.on('error', ()=>{
                inputFailed = true;
                child.kill('SIGKILL');
            });
            child.stdin?.end(options.input ?? '');
        });
    }
}
NotificationAgentProcess = __decorate([
    injectable()
], NotificationAgentProcess);

;

export { NotificationAgentProcessError, NotificationAgentProcess };
