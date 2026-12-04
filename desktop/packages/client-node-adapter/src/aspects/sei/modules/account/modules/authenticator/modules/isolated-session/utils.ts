
const configureAccountIsolatedSessionSecurity = (session)=>{
    session.on('will-download', (event)=>event.preventDefault());
    session.setPermissionCheckHandler(()=>false);
    session.setPermissionRequestHandler((_webContents, _permission, callback)=>{
        callback(false);
    });
    session.setDevicePermissionHandler(()=>false);
};

;

export { configureAccountIsolatedSessionSecurity };
