

const createNoopSubscription = async ()=>Object.freeze({
        unsubscribe: async ()=>undefined
    });
const isAllowedExternalUrl = (value)=>{
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch  {
        return false;
    }
};
const isValidSurfaceSize = (params)=>Number.isSafeInteger(params.width) && params.width > 0 && Number.isSafeInteger(params.height) && params.height > 0;
const isOptionalSurfaceDimension = (value)=>value === undefined || Number.isSafeInteger(value) && value > 0;
const isNonNegativeFinite = (value)=>Number.isFinite(value) && value >= 0;
const isValidSurfaceTransition = (transition)=>{
    if (transition.kind === (/* inlined export .SurfaceTransitionKind.Immediate */"immediate")) {
        return true;
    }
    if (transition.kind === (/* inlined export .SurfaceTransitionKind.Spring */"spring")) {
        return isNonNegativeFinite(transition.stiffness) && transition.stiffness > 0 && isNonNegativeFinite(transition.damping) && isNonNegativeFinite(transition.mass) && transition.mass > 0;
    }
    return isNonNegativeFinite(transition.visualDuration) && transition.visualDuration > 0 && transition.visualDuration <= 10 && isNonNegativeFinite(transition.bounce) && transition.bounce <= 1;
};
const isValidSurfacePreparation = (params)=>(params.width !== undefined || params.height !== undefined) && isOptionalSurfaceDimension(params.width) && isOptionalSurfaceDimension(params.height);
const isValidSurfaceSizeAnimation = (params)=>(params.width !== undefined || params.height !== undefined) && isOptionalSurfaceDimension(params.width) && isOptionalSurfaceDimension(params.height) && isValidSurfaceTransition(params.transition);

;

export { createNoopSubscription, isAllowedExternalUrl, isValidSurfaceSize, isOptionalSurfaceDimension, isNonNegativeFinite, isValidSurfaceTransition, isValidSurfacePreparation, isValidSurfaceSizeAnimation };
