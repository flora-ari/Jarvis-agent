
/** Frame step for a sprung resize; AppKit coalesces faster writes anyway. */ const SIZE_ANIMATION_FRAME_INTERVAL_MS = 1000 / 60;
/** Hard stop for a spring that never reaches rest, such as one with zero damping. */ const SIZE_ANIMATION_MAXIMUM_DURATION_MS = 10000;

;

export { SIZE_ANIMATION_FRAME_INTERVAL_MS, SIZE_ANIMATION_MAXIMUM_DURATION_MS };
