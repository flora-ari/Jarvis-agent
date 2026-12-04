import { lstatSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join, sep } from 'node:path';
import { getNativeDiagnosticTemporaryDirectory } from './native-diagnostic-temporary-directory';
// This is a handoff only. Collection, reporting, and failure UI belong to the
// native launcher and continue to work if this module is never reached.
export const completeEarlyLaunch = () => {
    try {
        const directory = process.env.TODAY_EARLY_LAUNCH_DIRECTORY;
        const id = process.env.TODAY_EARLY_LAUNCH_ID;
        if (!directory ||
            !id ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id)) {
            return;
        }
        if (process.platform !== 'win32') {
            try {
                const handoff = createRequire(import.meta.url)(join(process.resourcesPath, 'early-launch', 'posix-handoff.node'));
                if (handoff.complete()) {
                    return id.toLowerCase();
                }
            }
            catch {
                // A missing optional diagnostic binding must never prevent startup.
            }
        }
        const temporaryDirectory = getNativeDiagnosticTemporaryDirectory();
        if (!temporaryDirectory) {
            return;
        }
        const stat = lstatSync(directory);
        const root = realpathSync(temporaryDirectory);
        if (stat.isSymbolicLink() ||
            !stat.isDirectory() ||
            !realpathSync(directory).startsWith(root + sep) ||
            !/^today-early-launch-/iu.test(basename(directory)) ||
            (process.platform !== 'win32' &&
                (stat.uid !== process.getuid?.() || (stat.mode & 0o077) !== 0))) {
            return;
        }
        writeFileSync(join(directory, 'ready'), id + '\n', { flag: 'wx', mode: 0o600 });
        return id.toLowerCase();
    }
    catch {
        // Diagnostics are best effort, including read-only/full temporary volumes.
    }
    finally {
        for (const key of [
            'TODAY_EARLY_LAUNCH_DIRECTORY',
            'TODAY_EARLY_LAUNCH_ID',
            'TODAY_EARLY_LAUNCH_STDOUT_FD',
            'TODAY_EARLY_LAUNCH_STDERR_FD',
        ]) {
            delete process.env[key];
        }
    }
};
