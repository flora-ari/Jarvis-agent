import { resolveWindowsInstallationRoot } from '../../../../../../modules/windows-installation';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';






const MAX_FILE_BYTES = 64 * 1024;
const MAX_DIRECTORY_ENTRIES = 32;
const MAX_FILES = 16;
const ARCHIVE_DIRECTORY_ENTRIES = 256;
const ARCHIVE_MAX_FILES = 128;
const MAX_FINGERPRINTS = 128;
const RETENTION_MS = 14 * 24 * 60 * 60 * 1000;
const SCAN_BUDGET_MS = 50;
const ATTEMPT_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const REPORT_DIRECTORY = /^[a-zA-Z0-9_-]{1,64}$/u;
const oneOf = (...values)=>{
    const allowed = new Set(values);
    return (value)=>allowed.has(value) ? value : undefined;
};
const integer = (minimum, maximum)=>(value)=>{
        if (!/^-?\d{1,10}$/u.test(value)) {
            return undefined;
        }
        const number = Number(value);
        return number >= minimum && number <= maximum ? number : undefined;
    };
const unsigned = integer(0, 4294967295);
const native_diagnostics_exitCode = integer(-2147483648, 4294967295);
const native_diagnostics_flag = integer(0, 1);
const native_diagnostics_count = integer(0, 1000);
const native_diagnostics_uuid = (value)=>ATTEMPT_ID.test(value) && value !== '00000000-0000-0000-0000-000000000000' ? value : undefined;
const native_diagnostics_version = (value)=>/^\d{1,6}(?:\.\d{1,6}){1,3}$/u.test(value) ? value : undefined;
const native_diagnostics_build = (value)=>/^[1-9]\d{0,19}$/u.test(value) ? value : undefined;
const native_diagnostics_hresult = (value)=>{
    if (/^0x[\da-f]{8}$/iu.test(value)) {
        return Number.parseInt(value.slice(2), 16);
    }
    const code = native_diagnostics_exitCode(value);
    return typeof code === 'number' && code < 0 ? code + 4294967296 : code;
};
const preparationOperation = oneOf('create_directory', 'query_directory', 'validate_directory', 'open_update_lock', 'create_file', 'copy_file', 'publish_file', 'open_active_pointer', 'check_disk_space', 'write_file', 'flush_file', 'close_file', 'short_write', 'query_file_size', 'read_active_pointer', 'validate_active_pointer', 'generate_attempt_id', 'normalize_attempt_id', 'generate_directory_id', 'validate_directory_id', 'resolve_workspace_root', 'secure_workspace', 'create_workspace', 'create_workspace_phase', 'load_workspace_plugin');
const copyOperation = oneOf('copy_file', 'copy_directory', 'copy_item', 'perform_copy');
const native_diagnostics_phase = oneOf('begin', 'end');
const native_diagnostics_operations = [
    'previous_uninstall',
    'previous_uninstaller_copy',
    'previous_uninstaller_temp_exec',
    'previous_uninstaller_inplace_exec',
    'package_selection',
    'archive_extraction',
    'decompression',
    'copy',
    'direct_decompression',
    'verification',
    'installer_cache',
    'uninstaller_extraction',
    'registry',
    'start_menu_shortcut',
    'desktop_shortcut',
    'file_associations',
    'custom_install',
    'app_launch'
];
const native_diagnostics_schemas = {
    diagnostics: {
        attempt_id: native_diagnostics_uuid,
        diagnostic_id: native_diagnostics_uuid,
        upgrade_funnel_id: native_diagnostics_uuid,
        funnel_target_build: native_diagnostics_build,
        operation_kind: oneOf('install', 'upgrade', 'unknown'),
        stage: oneOf('initialization', 'architecture', 'package_selection', 'archive_extraction', 'decompression', 'direct_decompression', 'copy', 'verification', 'completed'),
        reason: oneOf('start', 'architecture_mismatch', 'archive_missing', 'decompression_failed', 'copy_failed', 'copy_preflight_failed', 'application_files_incomplete', 'success', 'cancelled', 'installer_failed', 'system_plugin_unavailable', 'unsupported_windows', 'unsupported_architecture', 'elevation_failed', 'previous_uninstall_failed', 'app_running', 'app_close_failed', 'previous_uninstall_retry', 'elevation_requires_admin', 'elevation_service_failed', 'registry_root_unsupported', 'archive_checksum_mismatch', 'archive_download_failed', 'transaction_preparation_failed', 'version_activation_failed', 'existing_install_location_conflict'),
        result: oneOf('success', 'failure'),
        exit_code: native_diagnostics_exitCode,
        callback_exit_code: native_diagnostics_exitCode,
        callback_error: native_diagnostics_flag,
        nsis_error: native_diagnostics_flag,
        copy_error: native_diagnostics_flag,
        copy_attempts: native_diagnostics_count,
        current_operation: oneOf(...native_diagnostics_operations),
        operation_phase: native_diagnostics_phase,
        uninstall_return_code: native_diagnostics_exitCode,
        uninstall_result_error: native_diagnostics_flag,
        uninstall_temp_exec_error: native_diagnostics_flag,
        uninstall_inplace_exec_error: native_diagnostics_flag,
        uninstall_attempts: native_diagnostics_count,
        uninstall_inplace_attempts: native_diagnostics_count,
        uninstall_retry_exhausted: native_diagnostics_flag
    },
    preparation_failure: {
        operation: preparationOperation,
        win32_error: unsigned
    },
    update_lock_failure: {
        access: oneOf('read'),
        attributes_after_failure: unsigned,
        attributes_query_error: unsigned
    },
    copy_failure: {
        operation: copyOperation,
        attempt: native_diagnostics_count,
        hresult: native_diagnostics_hresult
    },
    update: {
        id: native_diagnostics_uuid,
        upgrade_funnel_id: native_diagnostics_uuid,
        version: native_diagnostics_version,
        build: native_diagnostics_build,
        stage: oneOf('prepare', 'stage', 'trial', 'activate'),
        result: oneOf('pending', 'failure', 'success'),
        reason: integer(0, 255),
        win32_error: unsigned,
        failure_operation: preparationOperation
    },
    copy: {
        attempts: native_diagnostics_count,
        hresult: native_diagnostics_hresult,
        operation: copyOperation
    },
    integrity: {
        status: oneOf('skipped', 'started', 'success', 'failure'),
        trigger: oneOf('copy_error', 'direct_decompression', 'transaction'),
        reason: oneOf('ok', 'manifest_invalid', 'manifest_read', 'install_root', 'open', 'read', 'hash_mismatch', 'path', 'hash', 'workers', 'verifier_unavailable'),
        win32_error: unsigned,
        checked: integer(0, 1000000),
        failed_index: integer(0, 1000000)
    }
};
const previousDirectory = (value)=>value === 'none' || value === 'legacy' ? value : native_diagnostics_uuid(value);
const archiveSchemas = {
    activation: {
        active_version_directory_id: native_diagnostics_uuid,
        previous_version_directory_id: previousDirectory,
        target_version: native_diagnostics_version,
        target_build: native_diagnostics_build
    },
    post_install_launch: {
        status: oneOf('not_requested', 'no_interactive_shell', 'shell_process_lookup_failed', 'shell_process_open_failed', 'shell_token_open_failed', 'shell_token_size_invalid', 'shell_token_query_failed', 'shell_token_elevated', 'shell_invoked'),
        shell_result: oneOf('ok', 'fallback', 'einval', 'timeout', 'not_found', 'error', 'unsupported', 'unknown'),
        win32_error: unsigned
    },
    update: {
        ...native_diagnostics_schemas['update'],
        previous: previousDirectory,
        stage: oneOf('prepare', 'stage', 'trial', 'activate', 'success')
    }
};
const launchStages = [
    'active_pointer_unavailable',
    'active_target_unavailable',
    'launcher_create_process',
    'runtime_create_process',
    'js_handoff',
    'exited_before_handoff'
];
const launchSchema = {
    upgrade_funnel_id: native_diagnostics_uuid,
    producer: oneOf('bootstrap', 'native_launcher'),
    phase: oneOf('post_install_launch'),
    result: oneOf('success', 'failure', 'clean_exit'),
    win32_error: unsigned,
    exit_code: native_diagnostics_exitCode,
    launcher_pid: unsigned,
    child_pid: unsigned,
    target_role: oneOf('unknown', 'versioned_launcher', 'legacy_launcher', 'electron_runtime'),
    active_attempt_id: native_diagnostics_uuid,
    launcher_version: native_diagnostics_version,
    launcher_build: native_diagnostics_build,
    timestamp_ms: (value)=>/^\d{1,15}$/u.test(value) ? Number(value) : undefined
};
const parseIni = (text)=>{
    const sections = new Map();
    let fields;
    for (const line of text.split(/\r?\n/u)){
        const trimmed = line.trim();
        const section = /^\[([a-z_]+)\]$/u.exec(trimmed)?.[1];
        if (section) {
            fields = sections.get(section) ?? new Map();
            sections.set(section, fields);
        } else if (trimmed.startsWith('[')) {
            fields = undefined;
        } else if (fields) {
            const equals = trimmed.indexOf('=');
            if (equals > 0) {
                const key = trimmed.slice(0, equals).trim();
                // Ambiguous duplicate fields must not change a native observation's meaning.
                fields.set(key, fields.has(key) ? '' : trimmed.slice(equals + 1).trim());
            }
        }
    }
    return sections;
};
const project = (fields, schema)=>{
    const result = {};
    for (const [key, parse] of Object.entries(schema)){
        const value = fields.get(key);
        const parsed = value === undefined ? undefined : parse(value);
        if (parsed !== undefined) {
            result[key] = parsed;
        }
    }
    return result;
};
const localPath = (path)=>/^[a-z]:\\/iu.test(path) && path.length <= 32767 && !path.includes('\0');
const plainDirectory = (path, deadline)=>{
    if (!localPath(path)) {
        return false;
    }
    const root = external_node_path_.win32.parse(path).root;
    let current = root;
    try {
        for (const component of [
            '',
            ...path.slice(root.length).split('\\').filter(Boolean)
        ]){
            if (performance.now() >= deadline) {
                return false;
            }
            current = external_node_path_.win32.join(current, component);
            const stat = (0,external_node_fs_namespaceObject.lstatSync)(current);
            if (!stat.isDirectory() || stat.isSymbolicLink()) {
                return false;
            }
        }
        return external_node_path_.win32.normalize((0,external_node_fs_namespaceObject.realpathSync)(path)).toLowerCase() === external_node_path_.win32.normalize(path).toLowerCase();
    } catch  {
        return false;
    }
};
/** Imports native evidence only; it never decides an update outcome or changes native files. */ class WindowsUpdateNativeDiagnostics {
    constructor(options = {}){
        this.options = options;
        this.fingerprints = new Set();
        this.pending = new WeakMap();
    }
    collect(publicExecutable = process.execPath, archiveAttempt) {
        const upgradeFunnelId = archiveAttempt?.upgrade_funnel_id;
        if ((this.options.platform ?? process.platform) !== 'win32' || upgradeFunnelId !== undefined && !native_diagnostics_uuid(upgradeFunnelId)) {
            return [];
        }
        const now = Date.now();
        const deadline = performance.now() + (upgradeFunnelId ? 300 : SCAN_BUDGET_MS);
        const entryLimit = upgradeFunnelId ? ARCHIVE_DIRECTORY_ENTRIES : MAX_DIRECTORY_ENTRIES;
        const candidates = [];
        const snapshots = [];
        const collected = new Set();
        const inspected = new Set();
        const localAppData = this.options.localAppData ?? process.env.LOCALAPPDATA;
        const temporary = this.options.temporaryDirectory ?? process.env.TEMP;
        let filesRead = 0;
        if (localPath(publicExecutable)) {
            const installation = resolveWindowsInstallationRoot(publicExecutable);
            const current = this.currentJournal(installation, now, deadline);
            // A current failure must not wait behind historical directories or consume
            // the entire scan budget before its exact native journal is considered.
            if (current) {
                inspected.add(current.path);
                this.appendSnapshot(current, deadline, snapshots, collected, archiveAttempt);
                filesRead += 1;
            }
            const root = external_node_path_.win32.join(installation, '.today-update-attempts');
            this.scan(root, deadline, entryLimit, (name)=>{
                const id = name.endsWith('.ini') ? name.slice(0, -4) : '';
                if (native_diagnostics_uuid(id)) {
                    this.candidate(external_node_path_.win32.join(root, name), 'update_journal', now, deadline, candidates, id);
                }
            });
        }
        for (const base of new Set([
            localAppData,
            temporary
        ])){
            if (base && localPath(base)) {
                const root = external_node_path_.win32.join(base, 'Today', 'InstallerDiagnostics');
                this.scan(root, deadline, entryLimit, (name)=>{
                    if (REPORT_DIRECTORY.test(name)) {
                        this.candidate(external_node_path_.win32.join(root, name, 'report.ini'), 'installer_report', now, deadline, candidates);
                    }
                });
            }
        }
        if (localAppData && localPath(localAppData)) {
            const root = external_node_path_.win32.join(localAppData, 'Today', 'UpdateRecovery', 'Bootstrap');
            this.scan(root, deadline, entryLimit, (name)=>{
                if (native_diagnostics_uuid(name)) {
                    this.candidate(external_node_path_.win32.join(root, name, '.today-update-attempts', `${name}.ini`), 'bootstrap_journal', now, deadline, candidates, name);
                }
            });
        }
        candidates.sort((a, b)=>b.stat.mtimeMs - a.stat.mtimeMs);
        // Reserve read time even when enumerating historical random NSIS directories was slow.
        const readDeadline = upgradeFunnelId ? performance.now() + 250 : deadline;
        const fileLimit = upgradeFunnelId ? ARCHIVE_MAX_FILES : MAX_FILES;
        for (const candidate of candidates){
            if (filesRead >= fileLimit || performance.now() >= readDeadline) {
                break;
            }
            if (inspected.has(candidate.path)) {
                continue;
            }
            inspected.add(candidate.path);
            this.appendSnapshot(candidate, readDeadline, snapshots, collected, archiveAttempt);
            filesRead += 1;
        }
        return snapshots;
    }
    collectUpgradeLaunch(upgradeFunnelId) {
        const results = {};
        const base = this.options.localAppData ?? process.env.LOCALAPPDATA;
        const available = (this.options.platform ?? process.platform) === 'win32' && base && localPath(base) && native_diagnostics_uuid(upgradeFunnelId);
        const deadline = performance.now() + SCAN_BUDGET_MS;
        for (const stage of launchStages){
            results[stage] = 'unknown';
            if (!available || !base) {
                continue;
            }
            const file = external_node_path_.win32.join(base, 'Today', 'InstallerDiagnostics', 'upgrade-' + upgradeFunnelId, 'launch-' + stage.replaceAll('_', '-') + '.json');
            const read = this.readFile(file, 1024, deadline);
            if (!read) {
                continue;
            }
            try {
                const raw = JSON.parse(read.contents.toString('utf8'));
                const producer = stage === 'active_pointer_unavailable' || stage === 'active_target_unavailable' || stage === 'launcher_create_process' ? 'bootstrap' : 'native_launcher';
                if (raw?.schema_version !== 1 || raw.stage !== stage || raw.phase !== 'post_install_launch' || raw.producer !== producer || raw.upgrade_funnel_id !== upgradeFunnelId) {
                    continue;
                }
                const fields = {
                    stage
                };
                for (const [key, parse] of Object.entries(launchSchema)){
                    const value = raw[key];
                    fields[key] = (typeof value === 'string' || typeof value === 'number' ? parse(String(value)) : undefined) ?? 'unknown';
                }
                results[stage] = fields;
            } catch  {
            // Truncated or invalid native records remain unknown.
            }
        }
        return results;
    }
    acknowledge(snapshot) {
        const fingerprint = this.pending.get(snapshot);
        if (!fingerprint) {
            return;
        }
        this.pending.delete(snapshot);
        this.fingerprints.add(fingerprint);
        if (this.fingerprints.size > MAX_FINGERPRINTS) {
            const oldest = this.fingerprints.values().next().value;
            if (oldest) {
                this.fingerprints.delete(oldest);
            }
        }
    }
    scan(root, deadline, entryLimit, visit) {
        if (performance.now() >= deadline || !plainDirectory(root, deadline)) {
            return;
        }
        let directory;
        try {
            directory = (0,external_node_fs_namespaceObject.opendirSync)(root);
            for(let index = 0; index < entryLimit && performance.now() < deadline; index++){
                const entry = directory.readSync();
                if (!entry) {
                    break;
                }
                if (!entry.isSymbolicLink()) {
                    visit(entry.name);
                }
            }
        } catch  {
        // Missing or inaccessible native evidence must not affect startup or updates.
        } finally{
            try {
                directory?.closeSync();
            } catch  {
            // Closing a diagnostic directory must not affect the application.
            }
        }
    }
    candidate(path, source, now, deadline, candidates, attempt) {
        try {
            if (!plainDirectory(external_node_path_.win32.dirname(path), deadline)) {
                return;
            }
            const stat = (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (stat.isFile() && !stat.isSymbolicLink() && stat.size <= MAX_FILE_BYTES && stat.mtimeMs <= now && now - stat.mtimeMs <= RETENTION_MS) {
                candidates.push({
                    path,
                    source,
                    stat,
                    attempt
                });
            }
        } catch  {
        // Evidence can disappear while the native installer cleans up.
        }
    }
    currentJournal(root, now, deadline) {
        const pointer = this.readFile(external_node_path_.win32.join(root, '.today-latest'), 37, deadline)?.contents;
        if (pointer?.length !== 37 || pointer[36] !== 10) {
            return undefined;
        }
        const id = pointer.subarray(0, 36).toString('utf8');
        if (!native_diagnostics_uuid(id)) {
            return undefined;
        }
        const candidates = [];
        this.candidate(external_node_path_.win32.join(root, '.today-update-attempts', `${id}.ini`), 'update_journal', now, deadline, candidates, id);
        return candidates[0];
    }
    appendSnapshot(candidate, deadline, snapshots, collected, archiveAttempt) {
        const read = this.read(candidate, deadline, archiveAttempt);
        if (!read) {
            return;
        }
        this.appendEvidence(read.snapshot, snapshots, collected, Boolean(archiveAttempt));
        // NSIS captures the journal before closing its own handle. This frozen copy
        // remains available when the next runtime starts from another installation.
        if (archiveAttempt && candidate.source === 'installer_report' && read.transactionBytes) {
            const path = external_node_path_.win32.join(external_node_path_.win32.dirname(candidate.path), 'transaction.ini');
            const siblings = [];
            this.candidate(path, 'update_journal', Date.now(), deadline, siblings, read.nativeId);
            const sibling = siblings[0];
            if (sibling?.stat.size === read.transactionBytes) {
                const journal = this.read({
                    ...sibling,
                    expectedBytes: read.transactionBytes
                }, deadline, archiveAttempt);
                if (journal) {
                    this.appendEvidence(journal.snapshot, snapshots, collected, true);
                }
            }
        }
    }
    appendEvidence(snapshot, snapshots, collected, archive) {
        const evidence = Object.fromEntries(Object.entries(snapshot).filter(([key])=>key !== 'source_modified_at_ms'));
        if (archive && evidence['diagnostic_source'] === 'bootstrap_journal') {
            evidence['diagnostic_source'] = 'update_journal';
        }
        const fingerprint = (0,external_node_crypto_.createHash)('sha256').update(JSON.stringify(evidence)).digest('hex');
        if (!this.fingerprints.has(fingerprint) && !collected.has(fingerprint)) {
            collected.add(fingerprint);
            this.pending.set(snapshot, fingerprint);
            snapshots.push(snapshot);
        }
    }
    readFile(path, limit, deadline, expected) {
        let descriptor;
        try {
            if (!plainDirectory(external_node_path_.win32.dirname(path), deadline)) {
                return undefined;
            }
            const observed = expected ?? (0,external_node_fs_namespaceObject.lstatSync)(path);
            if (!observed.isFile() || observed.isSymbolicLink() || observed.nlink > 1 || observed.size > limit) {
                return undefined;
            }
            descriptor = (0,external_node_fs_namespaceObject.openSync)(path, 'r');
            const stat = (0,external_node_fs_namespaceObject.fstatSync)(descriptor);
            // Check the opened identity before reading, including a file swapped for a symlink.
            if (!stat.isFile() || stat.nlink > 1 || stat.size > limit || stat.dev !== observed.dev || stat.ino !== observed.ino) {
                return undefined;
            }
            const bytes = Buffer.alloc(limit + 1);
            let length = 0;
            let bytesRead = 0;
            do {
                if (performance.now() >= deadline) {
                    return undefined;
                }
                bytesRead = (0,external_node_fs_namespaceObject.readSync)(descriptor, bytes, length, bytes.length - length, null);
                length += bytesRead;
            }while (bytesRead > 0 && length < bytes.length);
            return length <= limit ? {
                contents: bytes.subarray(0, length),
                stat
            } : undefined;
        } catch  {
            return undefined;
        } finally{
            if (descriptor !== undefined) {
                try {
                    (0,external_node_fs_namespaceObject.closeSync)(descriptor);
                } catch  {
                // Closing a diagnostic file must not affect the application.
                }
            }
        }
    }
    read(candidate, deadline, archiveAttempt) {
        const upgradeFunnelId = archiveAttempt?.upgrade_funnel_id;
        const read = this.readFile(candidate.path, MAX_FILE_BYTES, deadline, candidate.stat);
        if (!read || candidate.expectedBytes !== undefined && read.contents.length !== candidate.expectedBytes) {
            return undefined;
        }
        try {
            const { contents } = read;
            const text = contents[0] === 0xff && contents[1] === 0xfe ? contents.subarray(2).toString('utf16le') : contents.toString('utf8').replace(/^\uFEFF/u, '');
            const sections = parseIni(text);
            const installer = candidate.source === 'installer_report';
            if (upgradeFunnelId && sections.get(installer ? 'diagnostics' : 'update')?.get('upgrade_funnel_id') !== upgradeFunnelId) {
                return undefined;
            }
            if (archiveAttempt && !installer && (sections.get('update')?.get('version') !== archiveAttempt.target_version || sections.get('update')?.get('build') !== archiveAttempt.target_build)) {
                return undefined;
            }
            const identity = candidate.source === 'installer_report' ? sections.get('diagnostics')?.get('attempt_id') ?? sections.get('diagnostics')?.get('diagnostic_id') : sections.get('update')?.get('id');
            if (!identity || !native_diagnostics_uuid(identity) || candidate.attempt && identity !== candidate.attempt) {
                return undefined;
            }
            const snapshot = {
                diagnostic_schema: 1,
                diagnostic_source: candidate.source,
                source_modified_at_ms: read.stat.mtimeMs,
                native_attempt_id: identity
            };
            const selectedSchemas = upgradeFunnelId ? {
                ...native_diagnostics_schemas,
                ...archiveSchemas
            } : native_diagnostics_schemas;
            for (const [section, schema] of Object.entries(selectedSchemas)){
                if (upgradeFunnelId && (installer ? section === 'update' : section === 'diagnostics' || section === 'post_install_launch' || section === 'activation')) {
                    continue;
                }
                const fields = sections.get(section);
                if (fields) {
                    const values = project(fields, schema);
                    if (upgradeFunnelId && (section === 'activation' || section === 'post_install_launch' || section === 'update')) {
                        for (const key of Object.keys(schema)){
                            values[key] ??= 'unknown';
                        }
                    }
                    if (Object.keys(values).length > 0) {
                        snapshot[section] = values;
                    }
                }
            }
            const operationFields = sections.get('operations');
            if (operationFields) {
                const observedOperations = {};
                for (const operation of native_diagnostics_operations){
                    const schema = {
                        phase: native_diagnostics_phase,
                        begin_error: native_diagnostics_flag,
                        end_error: native_diagnostics_flag,
                        begin_exit_code: native_diagnostics_exitCode,
                        end_exit_code: native_diagnostics_exitCode,
                        count: native_diagnostics_count
                    };
                    const fields = new Map(Object.keys(schema).map((key)=>[
                            key,
                            operationFields.get(`${operation}.${key}`) ?? ''
                        ]));
                    const values = project(fields, schema);
                    if (Object.keys(values).length > 0) {
                        observedOperations[operation] = values;
                    }
                }
                if (Object.keys(observedOperations).length > 0) {
                    snapshot['operations'] = observedOperations;
                }
            }
            const bytes = sections.get('archive')?.get('transaction_bytes');
            const transactionBytes = bytes && /^[1-9]\d{0,4}$/u.test(bytes) ? Number(bytes) : undefined;
            return {
                snapshot,
                nativeId: identity,
                ...transactionBytes && transactionBytes <= MAX_FILE_BYTES ? {
                    transactionBytes
                } : {}
            };
        } catch  {
            return undefined;
        }
    }
}

;

export { MAX_FILE_BYTES, MAX_DIRECTORY_ENTRIES, MAX_FILES, ARCHIVE_DIRECTORY_ENTRIES, ARCHIVE_MAX_FILES, MAX_FINGERPRINTS, RETENTION_MS, SCAN_BUDGET_MS, ATTEMPT_ID, REPORT_DIRECTORY, oneOf, integer, unsigned, native_diagnostics_exitCode, native_diagnostics_flag, native_diagnostics_count, native_diagnostics_uuid, native_diagnostics_version, native_diagnostics_build, native_diagnostics_hresult, preparationOperation, copyOperation, native_diagnostics_phase, native_diagnostics_operations, native_diagnostics_schemas, previousDirectory, archiveSchemas, launchStages, launchSchema, parseIni, project, localPath, plainDirectory, WindowsUpdateNativeDiagnostics };
