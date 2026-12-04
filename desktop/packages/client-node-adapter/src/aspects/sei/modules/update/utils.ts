import { base_InterfaceErrorCode } from '../../../../../../platform-interface/contract/base';
import { UPDATE_DOWNLOAD_ERROR_MESSAGE } from './consts';
import { UPDATE_CHECK_ERROR_MESSAGE } from './consts';
import { UPDATE_CANCELLED_MESSAGE } from './consts';
import { UPDATE_INSTALL_ERROR_MESSAGE } from './consts';
import { formatDiskSpaceErrorMessage } from './modules/disk-space-preflight/index';





const utils_initialUpdateState = (currentVersion, supported)=>{
    if (!supported) {
        return {
            currentVersion,
            requirement: (/* inlined export .UpdateRequirement.Optional */"optional"),
            status: (/* inlined export .UpdateStatus.Unsupported */"unsupported"),
            supportedActions: []
        };
    }
    return {
        currentVersion,
        requirement: (/* inlined export .UpdateRequirement.Optional */"optional"),
        status: (/* inlined export .UpdateStatus.Idle */"idle"),
        supportedActions: []
    };
};
const activeUpdateActions = (status)=>{
    if (canStartUpdateCheck(status)) {
        return [
            (/* inlined export .UpdateAction.Check */"check")
        ];
    }
    if (status === (/* inlined export .UpdateStatus.Ready */"ready")) {
        return [
            (/* inlined export .UpdateAction.Restart */"restart")
        ];
    }
    if (status === (/* inlined export .UpdateStatus.Available */"available")) {
        return [
            (/* inlined export .UpdateAction.Download */"download")
        ];
    }
    return [];
};
const applyUpdateStateChange = (state, change)=>{
    const nextState = {
        ...state,
        ...change
    };
    if (change.availableUpdate === undefined && 'availableUpdate' in change) {
        delete nextState.availableUpdate;
    }
    if (change.error === undefined && 'error' in change) {
        delete nextState.error;
    }
    if (nextState.status !== (/* inlined export .UpdateStatus.Failed */"failed") || change.failurePhase === undefined && 'failurePhase' in change) {
        delete nextState.failurePhase;
    }
    if (change.downloadProgress === undefined && 'downloadProgress' in change) {
        delete nextState.downloadProgress;
    }
    return nextState;
};
const canStartUpdateCheck = (status)=>{
    return status === (/* inlined export .UpdateStatus.Idle */"idle") || status === (/* inlined export .UpdateStatus.Checking */"checking") || status === (/* inlined export .UpdateStatus.UpToDate */"up-to-date") || status === (/* inlined export .UpdateStatus.Failed */"failed");
};
const isInstallPending = (status)=>{
    return status === (/* inlined export .UpdateStatus.Ready */"ready") || status === (/* inlined export .UpdateStatus.Applying */"applying") || status === (/* inlined export .UpdateStatus.RestartRequired */"restart-required") || status === (/* inlined export .UpdateStatus.ExternalHandoff */"external-handoff");
};
const updateError = (phase)=>({
        code: base_InterfaceErrorCode.NetworkError,
        message: phase === (/* inlined export .UpdateFailurePhase.Downloading */"downloading") ? UPDATE_DOWNLOAD_ERROR_MESSAGE : UPDATE_CHECK_ERROR_MESSAGE
    });
const updateFailureChange = (state, failurePhase, error)=>{
    const phase = failurePhase ?? state.failurePhase ?? (state.status === (/* inlined export .UpdateStatus.Downloading */"downloading") ? (/* inlined export .UpdateFailurePhase.Downloading */"downloading") : state.status === (/* inlined export .UpdateStatus.Checking */"checking") ? (/* inlined export .UpdateFailurePhase.Checking */"checking") : undefined);
    if (state.status === (/* inlined export .UpdateStatus.Failed */"failed") && state.failurePhase === phase) {
        return undefined;
    }
    return {
        downloadProgress: undefined,
        error: error ?? (state.status === (/* inlined export .UpdateStatus.Applying */"applying") ? updateInstallError() : updateError(phase ?? (/* inlined export .UpdateFailurePhase.Checking */"checking"))),
        failurePhase: phase,
        status: (/* inlined export .UpdateStatus.Failed */"failed"),
        supportedActions: [
            (/* inlined export .UpdateAction.Check */"check")
        ]
    };
};
const updateCancelledError = ()=>({
        code: base_InterfaceErrorCode.Cancelled,
        message: UPDATE_CANCELLED_MESSAGE
    });
const updateInstallError = ()=>({
        code: base_InterfaceErrorCode.Internal,
        message: UPDATE_INSTALL_ERROR_MESSAGE
    });
const updateDiskSpaceError = (requiredBytes, availableBytes)=>({
        code: base_InterfaceErrorCode.ResourceExhausted,
        message: formatDiskSpaceErrorMessage(requiredBytes, availableBytes)
    });

;

export { utils_initialUpdateState, activeUpdateActions, applyUpdateStateChange, canStartUpdateCheck, isInstallPending, updateError, updateFailureChange, updateCancelledError, updateInstallError, updateDiskSpaceError };
