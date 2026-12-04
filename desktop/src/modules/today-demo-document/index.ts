
/** Untrusted scene documents are excluded even when loaded as a top-level surface. */ const isTodayDemoSceneUrl = (value)=>{
    try {
        const { pathname } = new URL(value);
        return pathname === '/today-demo/scene' || pathname === '/today-demo/scene/';
    } catch  {
        return false;
    }
};

;

export { isTodayDemoSceneUrl };
