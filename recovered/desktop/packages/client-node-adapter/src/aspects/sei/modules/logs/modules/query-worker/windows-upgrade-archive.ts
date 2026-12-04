import { isUpdateAttemptId } from '../../../update/modules/funnel/store';
import { WindowsUpdateNativeDiagnostics } from '../../../update/modules/native-diagnostics/index';
import { UPDATE_BUILD } from '../../../update/modules/funnel/store';
import { isWindowsTargetReady } from '../../../update/modules/funnel/store';




const cleanString = (value, pattern)=>typeof value === 'string' && pattern.test(value) ? value : 'unknown';
const cleanInteger = (value, maximum)=>typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum ? value : 'unknown';
const windows_upgrade_archive_version = /^\d+(?:\.\d+){1,3}(?:[-+][0-9A-Za-z.-]{1,40})?$/u;
const windows_upgrade_archive_hash = /^[a-f0-9]{64}$/u;
const collectWindowsUpgradeArchive = async (observation, options = {})=>{
    const id = observation.upgrade_funnel_id;
    if (typeof id !== 'string' || !isUpdateAttemptId(id)) {
        throw new TypeError('Invalid upgrade funnel ID.');
    }
    const diagnostics = new WindowsUpdateNativeDiagnostics(options);
    const launch = diagnostics.collectUpgradeLaunch(id);
    const native = diagnostics.collect(options.publicExecutable, observation);
    const installers = native.filter((entry)=>entry['diagnostic_source'] === 'installer_report');
    const journals = native.filter((entry)=>entry['diagnostic_source'] !== 'installer_report');
    const runtime = {
        upgrade_funnel_id: id,
        timestamp_ms: cleanInteger(observation.timestamp_ms, Number.MAX_SAFE_INTEGER),
        source_build: cleanString(observation.source_build, UPDATE_BUILD),
        source_version: cleanString(observation.source_version, windows_upgrade_archive_version),
        target_build: cleanString(observation.target_build, UPDATE_BUILD),
        target_version: cleanString(observation.target_version, windows_upgrade_archive_version),
        actual_build: cleanString(observation.actual_build, UPDATE_BUILD),
        actual_version: cleanString(observation.actual_version, windows_upgrade_archive_version),
        actual_build_role: cleanString(observation.actual_build_role, /^(?:source|target)$/u),
        correlation_source: cleanString(observation.correlation_source, /^(?:launcher|applying_receipt)$/u),
        runtime_pid: cleanInteger(observation.runtime_pid, 0xffffffff),
        parent_pid: cleanInteger(observation.parent_pid, 0xffffffff),
        runtime_image_role: cleanString(observation.runtime_image_role, /^(?:versioned|root_runtime|unversioned)$/u),
        install_root_hash: cleanString(observation.install_root_hash, windows_upgrade_archive_hash),
        source_install_root_hash: cleanString(observation.source_install_root_hash, windows_upgrade_archive_hash),
        runtime_version_directory_id: typeof observation.runtime_version_directory_id === 'string' && isUpdateAttemptId(observation.runtime_version_directory_id) ? observation.runtime_version_directory_id : 'unknown'
    };
    return JSON.stringify({
        schema_version: 1,
        upgrade_funnel_id: id,
        runtime,
        prior_target_ready: observation.actual_build_role === 'source' && isWindowsTargetReady(observation.prior_target_ready, id, observation.target_version, observation.target_build, observation.timestamp_ms) ? observation.prior_target_ready : 'unknown',
        installer_reports: installers.length ? installers.map((entry)=>({
                ...entry,
                activation: entry['activation'] ?? 'unknown',
                post_install_launch: entry['post_install_launch'] ?? 'unknown'
            })) : 'unknown',
        transaction_journals: journals.length ? journals : 'unknown',
        native_launch: launch
    });
};

;

export { cleanString, cleanInteger, windows_upgrade_archive_version, windows_upgrade_archive_hash, collectWindowsUpgradeArchive };
