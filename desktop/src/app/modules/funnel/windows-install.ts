import { promises_ } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import * as external_node_path_ from 'node:path';
import * as external_node_timers_promises_namespaceObject from 'node:timers/promises';
import * as external_electron_ from 'electron';
import * as external_node_crypto_ from 'node:crypto';







const windows_install_ATTEMPT_ID = /^(?!00000000-0000-0000-0000-000000000000$)[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/u;
const windows_install_BUILD = /^[0-9]{1,20}$/u;
const STARTED_AT = /^[0-9]{13,15}$/u;
const MAX_ATTEMPT_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_COMMIT_WAIT_MS = 10000;
const readSmallFile = async (path, maximumSize)=>{
    try {
        const info = await (0,promises_.lstat)(path);
        if (info.isFile() && info.size <= maximumSize) {
            return await (0,promises_.readFile)(path, 'utf8');
        }
    } catch (error) {
        if (error.code !== 'ENOENT') {
            throw error;
        }
    }
};
const isCompletion = (value)=>{
    if (!value || typeof value !== 'object') {
        return false;
    }
    const { attempt_id, started_at, finished_at, target_build } = value;
    return typeof attempt_id === 'string' && windows_install_ATTEMPT_ID.test(attempt_id) && typeof started_at === 'number' && Number.isSafeInteger(started_at) && started_at > 0 && typeof finished_at === 'number' && Number.isSafeInteger(finished_at) && finished_at >= started_at && finished_at - started_at <= MAX_ATTEMPT_AGE_MS && typeof target_build === 'string' && windows_install_BUILD.test(target_build);
};
const windows_install_resolveCompletion = async (executable, finishedAt)=>{
    const payload = (0,external_node_path_.dirname)(executable);
    const versions = (0,external_node_path_.dirname)(payload);
    const root = (0,external_node_path_.dirname)(versions);
    const attempt = (0,external_node_path_.basename)(payload);
    if ((0,external_node_path_.basename)(versions).toLowerCase() !== 'versions' || !windows_install_ATTEMPT_ID.test(attempt)) {
        return undefined;
    }
    const journal = await readSmallFile((0,external_node_path_.join)(root, '.today-update-attempts', attempt + '.ini'), 65536);
    const updateSection = journal?.split(/\r?\n\[/u, 2)[0];
    if (!updateSection?.startsWith('[update]')) {
        return undefined;
    }
    const fields = new Map();
    for (const line of updateSection.split(/\r?\n/u).slice(1)){
        const separator = line.indexOf('=');
        if (separator > 0) {
            fields.set(line.slice(0, separator), line.slice(separator + 1));
        }
    }
    const startedAt = fields.get('install_funnel_started_at');
    const completion = {
        attempt_id: attempt,
        started_at: startedAt && STARTED_AT.test(startedAt) ? Number(startedAt) : undefined,
        finished_at: finishedAt,
        target_build: fields.get('build')
    };
    if (fields.get('id') !== attempt || fields.get('previous') !== 'none' || !isCompletion(completion)) {
        return undefined;
    }
    // A visible trial can report readiness just before the broker publishes its
    // active pointer. Only that pointer establishes the fresh install committed.
    const deadline = performance.now() + MAX_COMMIT_WAIT_MS;
    do {
        const active = await readSmallFile((0,external_node_path_.join)(root, '.today-active'), 37);
        if (active === attempt + '\n') {
            return completion;
        }
        if (active !== undefined || fields.get('result') === 'failure') {
            return undefined;
        }
        await (0,external_node_timers_promises_namespaceObject.setTimeout)(250);
    }while (performance.now() < deadline);
    return undefined;
};
let reportInFlight;
const reportWindowsInstallReady = async (emit, runtime)=>{
    const platform = runtime?.platform ?? process.platform;
    if (platform !== 'win32') {
        return;
    }
    if (reportInFlight) {
        return await reportInFlight;
    }
    const executable = runtime?.executable ?? process.execPath;
    const directory = (0,external_node_path_.join)(runtime?.userDataPath ?? external_electron_.app.getPath('userData'), 'windows-install-funnel');
    const report = async ()=>{
        const completion = await windows_install_resolveCompletion(executable, Date.now());
        if (completion) {
            await (0,promises_.mkdir)(directory, {
                recursive: true
            });
            const pending = (0,external_node_path_.join)(directory, completion.attempt_id + '.pending');
            const sent = (0,external_node_path_.join)(directory, completion.attempt_id + '.sent');
            if (await readSmallFile(sent, 2048) === undefined && await readSmallFile(pending, 2048) === undefined) {
                const staging = pending + '.' + (0,external_node_crypto_.randomUUID)();
                try {
                    await (0,promises_.writeFile)(staging, JSON.stringify(completion), {
                        flag: 'wx',
                        flush: true
                    });
                    await (0,promises_.rename)(staging, pending);
                } finally{
                    await (0,promises_.rm)(staging, {
                        force: true
                    });
                }
            }
        }
        let names;
        try {
            names = await (0,promises_.readdir)(directory);
        } catch (error) {
            if (error.code === 'ENOENT') {
                return;
            }
            throw error;
        }
        for (const name of names){
            const attempt = name.slice(0, -'.pending'.length);
            if (!name.endsWith('.pending') || !windows_install_ATTEMPT_ID.test(attempt)) {
                continue;
            }
            const pending = (0,external_node_path_.join)(directory, name);
            const raw = await readSmallFile(pending, 2048);
            let saved;
            try {
                saved = JSON.parse(raw ?? 'null');
            } catch  {
                continue;
            }
            if (!isCompletion(saved) || saved.attempt_id !== attempt) {
                continue;
            }
            // The native reporter may have exhausted its retries while offline.
            // Replay its original start before sending the matching completion.
            const entry = {
                attempt_id: saved.attempt_id,
                started_at: saved.started_at,
                operation_kind: 'install',
                target_build: saved.target_build
            };
            await emit({
                ...entry,
                result: 'started',
                phase: 'installer_entry',
                reason_code: 'start'
            });
            await emit({
                ...entry,
                result: 'success',
                finished_at: saved.finished_at,
                phase: 'app_shell_ready',
                actual_build: saved.target_build
            });
            await (0,promises_.rename)(pending, (0,external_node_path_.join)(directory, attempt + '.sent'));
        }
    };
    reportInFlight = report();
    try {
        await reportInFlight;
    } finally{
        reportInFlight = undefined;
    }
};

;

export { windows_install_ATTEMPT_ID, windows_install_BUILD, STARTED_AT, MAX_ATTEMPT_AGE_MS, MAX_COMMIT_WAIT_MS, readSmallFile, isCompletion, windows_install_resolveCompletion, reportInFlight, reportWindowsInstallReady };
