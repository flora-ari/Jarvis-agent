

/** Where an axis of `startLength` starting at `startOrigin` begins once it is `length` long. */ const resolveAnchoredOrigin = (startOrigin, startLength, length, anchor)=>{
    if (anchor === (/* inlined export .SurfaceResizeAnchor.End */"end")) {
        return startOrigin + startLength - length;
    }
    if (anchor === (/* inlined export .SurfaceResizeAnchor.Center */"center")) {
        // Truncate the half-difference toward zero so a grow and the matching
        // shrink move the origin by exactly opposite amounts.
        return startOrigin + Math.trunc((startLength - length) / 2);
    }
    return startOrigin;
};
/** Clamps a requested content length to a minimum and an available maximum. */ const clampContentLength = (requested, current, minimum, maximum)=>{
    const ceiling = Math.max(minimum, maximum);
    return Math.min(ceiling, Math.max(minimum, requested ?? current));
};

;

export { resolveAnchoredOrigin, clampContentLength };
