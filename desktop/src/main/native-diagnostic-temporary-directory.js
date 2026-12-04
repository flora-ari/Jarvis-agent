import { tmpdir } from 'node:os';
export const getNativeDiagnosticTemporaryDirectory = () => {
    if (process.platform !== 'win32') {
        return tmpdir();
    }
    // The Windows observer uses GetTempPathW: TMP, TEMP, then USERPROFILE.
    // Node's tmpdir() prefers TEMP, so it can reject the observer's valid directory.
    // Without these variables, GetTempPathW uses GetWindowsDirectoryW. Do not guess
    // that trusted root from SystemRoot/windir or Node's different fallback.
    return process.env.TMP || process.env.TEMP || process.env.USERPROFILE || undefined;
};
