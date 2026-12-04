import { sanitizeClientNodeWindowsLaunchEvidence } from './utils';
import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { windowsLaunchEvidenceEntry } from './utils';
import { uploadClientNodeCrashSource } from '../crash-upload/index';






/** Bootstrap-safe, immutable anonymous evidence. Queued means durable ownership, not delivery. */ const reportClientNodeWindowsLaunchEvidence = async (config, input)=>{
    try {
        const safe = sanitizeClientNodeWindowsLaunchEvidence(input);
        if (!safe || config.platform !== base_ClientRuntimePlatform.Windows || safe.environment !== config.defaultEnvironment) {
            return {
                upload_status: 'failed',
                upload_failure_reason: 'invalid_source'
            };
        }
        const source = `${JSON.stringify(windowsLaunchEvidenceEntry(safe))}\n`;
        if (Buffer.byteLength(source) > (/* inlined export .WINDOWS_LAUNCH_EVIDENCE_MAX_BYTES */32768)) {
            return {
                upload_status: 'failed',
                upload_failure_reason: 'source_too_large'
            };
        }
        // enqueue() snapshots the source synchronously before network work begins. The existing
        // profile/region outbox replays the archive and its independent Sentry warning after restart.
        return await uploadClientNodeCrashSource(config, {
            trigger: 'windows_launch_evidence',
            source,
            diagnosticReportId: safe.reportId,
            diagnosticRevision: safe.revision,
            launchAttemptId: safe.launchAttemptId,
            appVersion: safe.appVersion,
            capturedAt: safe.capturedAt,
            environment: safe.environment
        });
    } catch  {
        return {
            upload_status: 'failed',
            upload_failure_reason: 'storage_failed'
        };
    }
};

;

export { reportClientNodeWindowsLaunchEvidence };
