
const isSceneDocument = (value, origin)=>{
    try {
        const url = new URL(value);
        const source = new URL(url.searchParams.get('source') ?? '');
        return url.origin === origin && url.pathname === '/today-demo/scene' && source.protocol === 'http:' && source.hostname === '127.0.0.1' && !source.username && !source.password && !source.search && !source.hash && /^\/scene\/[a-zA-Z0-9_-]{16,128}$/u.test(source.pathname);
    } catch  {
        return false;
    }
};
const findScene = (frame, origin)=>{
    let current = frame;
    while(current){
        if (isSceneDocument(current.url, origin)) {
            return current;
        }
        current = current.parent;
    }
    return undefined;
};
/** A scene cannot shed its CSP by replacing itself or navigating a descendant. */ const blocksTodayDemoNavigation = (params)=>{
    const { frame, initiator, url, webOrigin, sceneDocumentOrigin } = params;
    const origin = sceneDocumentOrigin ?? webOrigin;
    const scene = findScene(frame, origin) ?? findScene(initiator, origin);
    if (!scene) {
        return false;
    }
    return frame !== scene || url !== scene.url;
};

;

export { isSceneDocument, findScene, blocksTodayDemoNavigation };
