import { base_ClientRuntimePlatform } from '../../../../../../../../platform-interface/contract/base';
import { startupErrorDiagnostic } from './diagnostics';
import { base_LogLevel } from '../../../../../../../../platform-interface/contract/base';
import { CLIENT_NODE_LOGS_CONFIG } from '../../../../../../consts/identifiers';
import { SentryLogsPushTarget } from '../sentry/index';
import { Container } from 'inversify';








const startup_integration_error_integrations = {
    linux_protocol_registration: {
        id: 'desktop_protocol_registration_failed',
        platform: base_ClientRuntimePlatform.Linux,
        stage: 'protocol_prepare',
        outcome: 'skipped'
    },
    windows_desktop: {
        id: 'desktop_desktop_unavailable',
        platform: base_ClientRuntimePlatform.Windows,
        stage: 'native_host_start',
        outcome: 'unavailable'
    },
    windows_downloads: {
        id: 'desktop_downloads_unavailable',
        platform: base_ClientRuntimePlatform.Windows,
        stage: 'native_host_start',
        outcome: 'unavailable'
    },
    windows_documents: {
        id: 'desktop_documents_unavailable',
        platform: base_ClientRuntimePlatform.Windows,
        stage: 'native_host_start',
        outcome: 'unavailable'
    }
};
/** Optional startup integrations report independent Errors without changing the launch outcome. */ const reportClientNodeStartupIntegrationError = async (config, kind, error, attemptId)=>{
    let timeout;
    let target;
    try {
        if (!Object.hasOwn(startup_integration_error_integrations, kind)) {
            return;
        }
        const integration = startup_integration_error_integrations[kind];
        if (config.platform !== integration.platform) {
            return;
        }
        const payload = {
            reporting_source: 'bootstrap',
            integration_kind: kind,
            launch_stage: integration.stage,
            outcome: integration.outcome
        };
        if (typeof attemptId === 'string' && /^[0-9a-f-]{36}$/u.test(attemptId)) {
            payload.launch_attempt_id = attemptId;
        }
        for (const [key, value] of Object.entries(startupErrorDiagnostic(error))){
            payload[`error_${key}`] = value;
        }
        if (kind !== 'linux_protocol_registration') {
            payload.error_phase = 'native_environment';
            payload.error_path_key = kind.slice('windows_'.length);
        }
        const entry = {
            anonymous: true,
            issue: true,
            id: integration.id,
            level: base_LogLevel.Error,
            layer: 'node',
            platform: config.platform,
            app_version: config.appVersion,
            runtime_environment: config.defaultEnvironment,
            time: Date.now(),
            payload
        };
        const container = new Container({
            autobind: true,
            defaultScope: 'Singleton'
        });
        container.bind(CLIENT_NODE_LOGS_CONFIG).toConstantValue(config);
        target = container.get(SentryLogsPushTarget);
        const deadline = new Promise((resolve)=>{
            timeout = setTimeout(resolve, (/* inlined export .STARTUP_FAILURE_REPORT_TIMEOUT_MS */5000));
            timeout.unref();
        });
        await Promise.race([
            target.push(entry),
            deadline
        ]);
    } catch  {
    // Optional diagnostics must never turn an unavailable integration into a launch failure.
    } finally{
        clearTimeout(timeout);
        try {
            target?.dispose();
        } catch  {
        // Releasing the independent diagnostic target must not affect startup.
        }
    }
};

;

export { startup_integration_error_integrations, reportClientNodeStartupIntegrationError };
