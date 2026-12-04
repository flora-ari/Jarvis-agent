import { lstatSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { getNativeDiagnosticTemporaryDirectory } from './native-diagnostic-temporary-directory';
// The native observer owns crash detection, reporting and UI. This bridge only
// supplies the selected log location and final, non-cancellable exit receipts.
export class DesktopAppCrashMonitor {
    directory;
    id;
    identity;
    appGateEntered = false;
    startupFinished = false;
    constructor(application) {
        try {
            const directory = process.env.TODAY_APP_MONITOR_DIRECTORY;
            const id = process.env.TODAY_APP_MONITOR_ID;
            if (!directory ||
                !id ||
                !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id)) {
                return;
            }
            const temporaryDirectory = getNativeDiagnosticTemporaryDirectory();
            if (!temporaryDirectory) {
                return;
            }
            const stat = lstatSync(directory);
            const canonical = realpathSync(directory);
            if (!stat.isDirectory() ||
                stat.isSymbolicLink() ||
                dirname(canonical) !== realpathSync(temporaryDirectory) ||
                !/^today-app-monitor-/u.test(basename(canonical)) ||
                (process.platform !== 'win32' &&
                    (stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0))) {
                return;
            }
            this.directory = canonical;
            this.id = id;
            this.identity = { dev: stat.dev, ino: stat.ino };
            application.on('quit', (_event, code) => this.recordExit(code));
            process.on('exit', (code) => this.recordExit(code));
        }
        catch {
            // Diagnostics must not make startup dependent on a temporary volume.
        }
        finally {
            delete process.env.TODAY_APP_MONITOR_DIRECTORY;
            delete process.env.TODAY_APP_MONITOR_ID;
        }
    }
    configure(context) {
        try {
            if (!['dev', 'staging', 'prod'].includes(context.defaultEnvironment) ||
                !isAbsolute(context.filePath) ||
                basename(context.filePath) !== 'client.ndjson' ||
                // A control character would break the native line-oriented protocol.
                // eslint-disable-next-line no-control-regex
                /[\u0000-\u001f\u007f]/u.test(context.filePath) ||
                Buffer.byteLength(context.filePath, 'utf8') > 4000) {
                return;
            }
            this.write('context', `${this.header()}${context.defaultEnvironment}\n${context.filePath}\n`);
        }
        catch {
            // Selecting a local log path must never interfere with application setup.
        }
    }
    markHandledExit() {
        // Only call immediately before the existing recovery path's app.exit(1).
        // A real native signal/exception still takes precedence in the observer.
        this.recordExit(1);
        this.write('handled', `${this.id}\n`);
    }
    markAppGateEntered() {
        if (!this.appGateEntered) {
            this.appGateEntered = this.write('app_gate', `${this.id}\n`);
        }
    }
    markStartupReady(surface) {
        this.recordStartup('success', surface);
    }
    markStartupExcluded(reason) {
        this.recordStartup('excluded', reason);
    }
    markStartupFailed(reason) {
        this.recordStartup('failure', reason);
    }
    recordStartup(result, reason) {
        if (!this.startupFinished) {
            this.startupFinished = this.write('startup', `${this.header()}${result}\n${reason}\n`);
        }
    }
    header() {
        return `today-app-monitor-v1\n${this.id}\n`;
    }
    recordExit(code) {
        try {
            if (Number.isInteger(code) && code >= 0 && code <= 0xffff_ffff) {
                this.write('exit', `${this.header()}${code}\n`);
            }
        }
        catch {
            // Exit hooks cannot delay or prevent application termination.
        }
    }
    write(name, contents) {
        let temporary;
        let created = false;
        try {
            const directory = this.directory;
            if (!directory || !this.id || !this.identity) {
                return false;
            }
            const stat = lstatSync(directory);
            if (!stat.isDirectory() ||
                stat.isSymbolicLink() ||
                stat.dev !== this.identity.dev ||
                stat.ino !== this.identity.ino ||
                (process.platform !== 'win32' &&
                    (stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0))) {
                return false;
            }
            temporary = join(directory, `${name}.${process.pid}.tmp`);
            writeFileSync(temporary, contents, { flag: 'wx', mode: 0o600 });
            created = true;
            renameSync(temporary, join(directory, name));
            temporary = undefined;
            return true;
        }
        catch {
            // Read-only/full disks and a concurrently exiting observer are harmless.
            return false;
        }
        finally {
            if (temporary && created) {
                try {
                    unlinkSync(temporary);
                }
                catch {
                    // The observer can clean an abandoned metadata file after termination.
                }
            }
        }
    }
}
