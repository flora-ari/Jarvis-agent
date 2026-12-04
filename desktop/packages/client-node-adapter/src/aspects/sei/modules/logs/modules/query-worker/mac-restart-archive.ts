import { readRestartEvidence } from '../../../update/modules/restart-journal/index';
import { RESTART_OBSERVATION_MS } from '../../../update/modules/restart-journal/index';
import { readMacShipItExcerpts } from '../../../update/modules/funnel/macos';




/** The caller may upload after a later check or relaunch; keep other attempts out of its window. */ const collectMacRestartArchive = async (paths, channel, request, now = Date.now())=>{
    const attempts = readRestartEvidence(paths.userData, channel, now);
    const start = request.selection.start ?? 0;
    const end = request.selection.end ?? now + 1;
    const windows = [];
    const selected = attempts.filter((attempt, index)=>{
        if (request.restartId !== undefined && request.restartId !== attempt.restart_id) return false;
        if (attempt.requested_at < start || attempt.requested_at >= end) return false;
        if (attempt.native_handoff_at !== undefined && attempt.shipItCursors !== undefined && attempt.install_path_matches !== false) {
            // An empty cursor array means the log did not yet exist; an absent snapshot has no baseline.
            const until = Math.min(end, now + 1, attempt.requested_at + RESTART_OBSERVATION_MS, attempts[index + 1]?.requested_at ?? Infinity, (attempt.next_launch_at ?? Infinity) + 1);
            if (until > attempt.native_handoff_at) windows.push({
                id: attempt.restart_id,
                start: attempt.native_handoff_at,
                end: until,
                cursors: attempt.shipItCursors
            });
        }
        return true;
    });
    if (!selected.length) return undefined;
    const excerpts = await readMacShipItExcerpts(paths.executable, paths.home, windows);
    const records = selected.map((attempt)=>({
            restart_id: attempt.restart_id,
            attempt_id: attempt.attempt_id,
            upgrade_funnel_id: attempt.upgrade_funnel_id,
            source_version: attempt.source_version,
            source_build: attempt.source_build,
            target_version: attempt.target_version,
            target_build: attempt.target_build,
            requested_at: attempt.requested_at,
            waiting_for_native_at: attempt.waiting_for_native_at,
            native_staged_at: attempt.native_staged_at,
            install_prepared_at: attempt.install_prepared_at,
            native_handoff_at: attempt.native_handoff_at,
            before_quit_at: attempt.before_quit_at,
            will_quit_at: attempt.will_quit_at,
            quit_at: attempt.quit_at,
            still_running_at: attempt.still_running_at,
            failure_at: attempt.failure_at,
            failure: attempt.failure,
            next_launch_at: attempt.next_launch_at,
            actual_version: attempt.actual_version,
            actual_build: attempt.actual_build,
            install_path_matches: attempt.install_path_matches,
            shipit: excerpts.get(attempt.restart_id) ?? []
        }));
    return JSON.stringify({
        version: 1,
        restarts: records
    });
};

;

export { collectMacRestartArchive };
