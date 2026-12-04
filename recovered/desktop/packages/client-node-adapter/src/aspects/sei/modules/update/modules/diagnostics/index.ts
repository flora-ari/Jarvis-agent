import { ownValue } from '../../../logs/modules/error-diagnostics/utils';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { base_UpdateCheckTrigger } from '../../../../../../../../platform-interface/contract/base';
import { uncaughtExceptionDiagnostic } from '../../../logs/modules/uncaught-exception/utils';





const updaterErrorCodes = new Set([
    'ERR_CHECKSUM_MISMATCH',
    'ERR_UPDATER_INVALID_BUILD',
    'ERR_UPDATER_INVALID_CHANNEL',
    'ERR_UPDATER_INVALID_PROVIDER_CONFIGURATION',
    'ERR_UPDATER_INVALID_SIGNATURE',
    'ERR_UPDATER_INVALID_VERSION',
    'ERR_UPDATER_OLD_FILE_NOT_FOUND',
    'ERR_UPDATER_TODAY_DOWNLOAD_FAILED',
    'ERR_UPDATER_UNSUPPORTED_PROVIDER',
    'ERR_UPDATER_WEB_INSTALLER_DISABLED',
    'ERR_UPDATER_ZIP_FILE_NOT_FOUND',
    'ERR_UPDATER_INSTALLER_MISSING',
    'ERR_UPDATER_INSTALLER_INVALID',
    'ERR_UPDATER_INSTALLER_INVALID_PE',
    'ERR_UPDATER_DISK_SPACE_INSUFFICIENT',
    'ERR_UPDATER_MAC_READONLY_VOLUME',
    'ERR_UPDATER_MAC_APP_TRANSLOCATION'
]);
const diagnostics_errorMessage = (error)=>{
    const message = ownValue(error, 'message');
    return typeof message === 'string' ? message : '';
};
const shouldCooldownMacDownloadFailure = (error)=>{
    const code = ownValue(error, 'code');
    if (code === 'ERR_UPDATER_MAC_READONLY_VOLUME' || code === 'ERR_UPDATER_MAC_APP_TRANSLOCATION' || code === 'ENOSPC' || code === 'EDQUOT' || code === 'EROFS') {
        return true;
    }
    const message = diagnostics_errorMessage(error);
    return /OSStatus error -6000[56]/iu.test(message) || /No space left on device/iu.test(message) || /Could not read update request/iu.test(message) || /read-only volume|App Translocation/iu.test(message);
};
const networkErrorCodes = new Set([
    'EAI_AGAIN',
    'ECONNABORTED',
    'ECONNREFUSED',
    'ECONNRESET',
    'EHOSTUNREACH',
    'ENETUNREACH',
    'ENOTFOUND',
    'EPIPE',
    'ERR_SOCKET_TIMEOUT',
    'ETIMEDOUT'
]);
const downloadReasonCodePattern = /^[a-z0-9_]{1,32}$/u;
const diagnostics_errorCode = (error)=>{
    const direct = ownValue(error, 'code');
    if (typeof direct === 'string') {
        return direct;
    }
    const cause = ownValue(error, 'cause');
    const nested = ownValue(cause, 'code');
    return typeof nested === 'string' ? nested : undefined;
};
const applyFailureReason = (error)=>{
    switch(diagnostics_errorCode(error)){
        case 'ERR_UPDATER_INSTALLER_MISSING':
        case 'ENOENT':
            return 'installer_missing';
        case 'ERR_UPDATER_INSTALLER_INVALID':
        case 'ERR_UPDATER_INSTALLER_INVALID_PE':
            return 'installer_invalid';
        case 'ERR_UPDATER_MAC_READONLY_VOLUME':
            return 'mac_readonly_volume';
        case 'ERR_UPDATER_MAC_APP_TRANSLOCATION':
            return 'mac_app_translocation';
        case 'ERR_UPDATER_DISK_SPACE_INSUFFICIENT':
        case 'ENOSPC':
        case 'EDQUOT':
            return 'install_disk_full';
        case 'EACCES':
        case 'EPERM':
        case 'EROFS':
            return 'install_permission_denied';
    }
    const message = diagnostics_errorMessage(error);
    if (/OSStatus error -6000[56]/iu.test(message)) {
        return 'mac_authorization_failed';
    }
    if (/Could not read update request/iu.test(message)) {
        return 'mac_shipit_request_unreadable';
    }
    if (/No space left on device/iu.test(message)) {
        return 'install_disk_full';
    }
    return undefined;
};
/**
 * Funnel reasons describe observed failure evidence independently of the public
 * update state. The range downloader's terminal marker is the only exclusion.
 */ const downloadFailureReason = (phase, error)=>{
    if (phase === (/* inlined export .UpdateStatus.Applying */"applying")) {
        return applyFailureReason(error);
    }
    if (phase !== (/* inlined export .UpdateStatus.Downloading */"downloading") && phase !== (/* inlined export .UpdateStatus.Ready */"ready")) {
        return undefined;
    }
    const code = diagnostics_errorCode(error);
    switch(code){
        case 'ERR_UPDATER_TODAY_DOWNLOAD_FAILED':
            if (phase === (/* inlined export .UpdateStatus.Downloading */"downloading")) {
                return 'download_failed';
            }
            break;
        case 'ERR_UPDATER_MAC_READONLY_VOLUME':
            return 'mac_readonly_volume';
        case 'ERR_UPDATER_MAC_APP_TRANSLOCATION':
            return 'mac_app_translocation';
        case 'ERR_UPDATER_DISK_SPACE_INSUFFICIENT':
        case 'ENOSPC':
        case 'EDQUOT':
            return 'download_disk_full';
        case 'EACCES':
        case 'EPERM':
        case 'EROFS':
            return 'download_permission_denied';
        case 'ERR_CHECKSUM_MISMATCH':
            return 'download_checksum_mismatch';
        case 'ERR_UPDATER_INVALID_SIGNATURE':
            return 'download_signature_invalid';
        case 'EIO':
        case 'EBUSY':
        case 'ENOENT':
        case 'ENOTDIR':
        case 'EISDIR':
        case 'EMFILE':
        case 'ENFILE':
        case 'ERR_UPDATER_OLD_FILE_NOT_FOUND':
            return 'download_io_failed';
        case 'ERR_UPDATER_ZIP_FILE_NOT_FOUND':
            return 'update_staging_failed';
    }
    if (phase === (/* inlined export .UpdateStatus.Downloading */"downloading") && code !== undefined && networkErrorCodes.has(code)) {
        return 'download_network_error';
    }
    const message = diagnostics_errorMessage(error);
    if (/OSStatus error -6000[56]/iu.test(message)) {
        return 'mac_authorization_failed';
    }
    if (/Could not read update request/iu.test(message)) {
        return 'mac_shipit_request_unreadable';
    }
    if (/No space left on device/iu.test(message)) {
        return 'download_disk_full';
    }
    if (phase === (/* inlined export .UpdateStatus.Downloading */"downloading") && (/\bnet::ERR_[A-Z0-9_]+\b/u.test(message) || /\b(?:ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNABORTED)\b/u.test(message))) {
        return 'download_network_error';
    }
    return phase === (/* inlined export .UpdateStatus.Ready */"ready") ? 'update_staging_failed' : 'download_unknown';
};
const actionablePackageFailureReasons = new Set([
    'download_disk_full',
    'download_permission_denied',
    'download_checksum_mismatch',
    'download_signature_invalid',
    'download_io_failed',
    'update_staging_failed',
    'mac_readonly_volume',
    'mac_app_translocation',
    'mac_authorization_failed',
    'mac_shipit_request_unreadable'
]);
/** The caller has observed the terminal update failure, after provider recovery. */ const shouldReportUpdateFailureIssue = (state, failedPhase, reason)=>{
    if (state.error?.code === base_InterfaceErrorCode.Cancelled) return false;
    const trigger = state.attempt?.trigger;
    return state.requirement === (/* inlined export .UpdateRequirement.Required */"required") || failedPhase === (/* inlined export .UpdateStatus.Applying */"applying") || reason !== undefined && actionablePackageFailureReasons.has(reason) || failedPhase === (/* inlined export .UpdateStatus.Downloading */"downloading") && (trigger === base_UpdateCheckTrigger.Manual || trigger === base_UpdateCheckTrigger.ManualRetry);
};
/** Reuse the runtime's defensive, credential/path/PII sanitizer before bounding the update record. */ const updateErrorDiagnostic = (error)=>{
    const diagnostic = {
        ...uncaughtExceptionDiagnostic(error)
    };
    const code = ownValue(error, 'code');
    if (typeof code === 'string' && updaterErrorCodes.has(code)) {
        diagnostic.code = code;
    }
    const reasonCode = ownValue(error, 'reasonCode');
    if (typeof reasonCode === 'string' && downloadReasonCodePattern.test(reasonCode)) {
        diagnostic.reason_code = reasonCode;
    }
    const bound = (detail)=>{
        const result = {
            ...detail
        };
        for (const [key, limit] of [
            [
                'message',
                2048
            ],
            [
                'stack',
                8192
            ]
        ]){
            const value = result[key];
            if (typeof value === 'string' && value.length > limit) {
                result[key] = value.slice(0, limit);
                result[`${key}_truncated`] = true;
            }
        }
        delete result.causes;
        return result;
    };
    const result = bound(diagnostic);
    const causes = diagnostic.causes;
    if (Array.isArray(causes)) {
        result.causes = causes.slice(0, 2).map((cause)=>cause !== null && typeof cause === 'object' && !Array.isArray(cause) ? bound(cause) : {});
        if (causes.length > 2) {
            result.causes_truncated = true;
        }
    }
    return result;
};

;

export { updaterErrorCodes, diagnostics_errorMessage, shouldCooldownMacDownloadFailure, networkErrorCodes, downloadReasonCodePattern, diagnostics_errorCode, applyFailureReason, downloadFailureReason, actionablePackageFailureReasons, shouldReportUpdateFailureIssue, updateErrorDiagnostic };
