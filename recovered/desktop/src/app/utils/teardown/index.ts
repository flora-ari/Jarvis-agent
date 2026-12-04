
const tryCloseRemoteDebugging = async (remoteDebugging)=>{
    try {
        await remoteDebugging.close();
    } catch (error) {
        console.error('[desktop] failed to close remote debugging bridge', error);
    }
};
const cleanupAfterFailure = async (params)=>{
    const { networkInspector, nodeAdapter, platform, protocolRegistration, remoteDebugging } = params;
    try {
        await protocolRegistration.dispose();
    } catch  {
        console.error('[desktop] failed to restore protocol registration');
    }
    if (nodeAdapter) {
        try {
            await nodeAdapter.dispose({
                forLaunchCrash: true
            });
        } catch (error) {
            console.error('[desktop] failed to dispose the client Node adapter', error);
        }
    }
    await tryCloseRemoteDebugging(remoteDebugging);
    try {
        await platform.stop();
    } catch (error) {
        console.error('[desktop] failed to stop the platform host', error);
    }
    try {
        networkInspector.dispose();
    } catch  {
        console.error('[desktop] failed to dispose network inspection');
    }
};

;

export { tryCloseRemoteDebugging, cleanupAfterFailure };
