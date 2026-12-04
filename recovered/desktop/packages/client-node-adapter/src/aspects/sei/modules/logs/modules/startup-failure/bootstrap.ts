import { LAUNCH_CRASH_ID } from './consts';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { startupDiagnosticsPayload } from './diagnostics';
import { uploadClientNodeCrashDiagnostics } from '../crash-upload/index';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { SentryLogsPushTarget } from '../sentry/index';
import { Container } from 'inversify';









/** Failure-only bootstrap path: bounded diagnostic archive without Adapter, Native RPC or account. */ const reportClientNodeBootstrapFailure = async (config)=>{
    let timeout;
    let target;
    try {
        const diagnostic = {
            anonymous: true,
            id: `${LAUNCH_CRASH_ID}_detected`,
            level: base_LogLevel.Error,
            layer: 'node',
            platform: config.platform,
            app_version: config.appVersion,
            runtime_environment: config.defaultEnvironment,
            time: Date.now(),
            payload: {
                ...startupDiagnosticsPayload(config),
                reporting_source: 'bootstrap'
            }
        };
        let upload;
        try {
            // The uploader persists before its first await and owns the bounded upload/retry budget.
            upload = await uploadClientNodeCrashDiagnostics(config, [
                diagnostic
            ]);
        } catch  {
            // Independent Sentry delivery remains available even when archive persistence fails.
            upload = {
                upload_status: 'failed'
            };
        }
        const container = new Container({
            autobind: true,
            defaultScope: 'Singleton'
        });
        container.bind(CLIENT_NODE_LOGS_CONFIG).toConstantValue(config);
        target = container.get(SentryLogsPushTarget);
        const entry = {
            ...diagnostic,
            id: LAUNCH_CRASH_ID,
            issue: true,
            time: Date.now(),
            payload: {
                ...diagnostic.payload,
                ...startupDiagnosticsPayload(config),
                ...upload
            }
        };
        console.error('[desktop] launch diagnostic', entry);
        const deadline = new Promise((resolve)=>{
            timeout = setTimeout(resolve, (/* inlined export .STARTUP_FAILURE_REPORT_TIMEOUT_MS */5000));
        });
        await Promise.race([
            target.push(entry),
            deadline
        ]);
    } catch  {
    // The original launch error remains authoritative, including offline/invalid-config cases.
    } finally{
        clearTimeout(timeout);
        try {
            target?.dispose();
        } catch  {
        // Releasing an optional telemetry target must not replace the launch failure.
        }
    }
};

;

export { reportClientNodeBootstrapFailure };
