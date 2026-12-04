import { RECORDING_CAPSULE_WINDOW_WIDTH } from './consts';
import { RECORDING_CAPSULE_WINDOW_HEIGHT } from './consts';



const defaultRecordingCapsuleBounds = (workArea)=>({
        width: RECORDING_CAPSULE_WINDOW_WIDTH,
        height: RECORDING_CAPSULE_WINDOW_HEIGHT,
        x: Math.round(workArea.x + (workArea.width - RECORDING_CAPSULE_WINDOW_WIDTH) / 2),
        y: Math.round(workArea.y + (/* inlined export .RECORDING_CAPSULE_WINDOW_TOP_INSET */70) - (/* inlined export .RECORDING_CAPSULE_WINDOW_MARGIN */8))
    });
const clampRecordingCapsuleBounds = (bounds, workArea)=>({
        ...bounds,
        x: Math.round(Math.max(workArea.x, Math.min(bounds.x, workArea.x + workArea.width - bounds.width))),
        y: Math.round(Math.max(workArea.y, Math.min(bounds.y, workArea.y + workArea.height - bounds.height)))
    });

;

export { defaultRecordingCapsuleBounds, clampRecordingCapsuleBounds };
