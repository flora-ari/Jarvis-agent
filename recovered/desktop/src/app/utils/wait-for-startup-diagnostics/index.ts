

/** Called only after the original launch failure has frozen, before its archive is serialized. */ const waitForStartupDiagnostics = async (platform)=>{
    let timer;
    try {
        // The native capture has its own deadline. Wait before the uploader freezes the archive.
        await platform.waitForStartupFailureCapture?.();
    } catch  {
    // A capture failure must still allow the remaining diagnostic probes and teardown.
    }
    try {
        if (!platform.waitForStartupDiagnostics) {
            return;
        }
        const deadline = new Promise((resolve)=>{
            timer = setTimeout(resolve, (/* inlined export .PLATFORM_HOST_SPAWN_PROBE_BUDGET_MS */250));
            timer.unref();
        });
        await Promise.race([
            platform.waitForStartupDiagnostics(),
            deadline
        ]);
    } catch  {
    // Supplemental evidence must never replace the original startup error.
    } finally{
        clearTimeout(timer);
    }
};

;

export { waitForStartupDiagnostics };
