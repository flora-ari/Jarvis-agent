

/**
 * The floating surface contains capture controls; idle, a first start, processing and
 * failure stay in the main app. The idle capsule exists in the design but is out of scope.
 */ const isRecordingCapsulePresentable = (state)=>state?.phase === (/* inlined export .RecordPhase.Recording */"recording") || state?.phase === (/* inlined export .RecordPhase.Paused */"paused") || state?.phase === (/* inlined export .RecordPhase.Starting */"starting") && state.resuming === true;
/** A resume keeps the paused capsule; anything else that is not recording maps to idle. */ const resolveRecordingCapsuleVisualPhase = (state)=>{
    if (state?.phase === (/* inlined export .RecordPhase.Recording */"recording")) {
        return 'recording';
    }
    if (state?.phase === (/* inlined export .RecordPhase.Paused */"paused")) {
        return 'paused';
    }
    if (state?.phase === (/* inlined export .RecordPhase.Starting */"starting") && state.resuming === true) {
        return 'paused';
    }
    return 'idle';
};
const hasRecordingCapsuleWarning = (state)=>(state?.phase === (/* inlined export .RecordPhase.Recording */"recording") || state?.phase === (/* inlined export .RecordPhase.Paused */"paused")) && state.warning === (/* inlined export .RecordWarning.NoSound */"no-sound");

;

export { isRecordingCapsulePresentable, resolveRecordingCapsuleVisualPhase, hasRecordingCapsuleWarning };
