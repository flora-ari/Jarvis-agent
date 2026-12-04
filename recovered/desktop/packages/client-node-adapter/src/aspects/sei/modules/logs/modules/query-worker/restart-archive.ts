import { readRestartEvidence } from '../../../update/modules/restart-journal/index';



/** Collects sanitized cross-platform restart journal records for returned-update archives. */ const collectRestartJournalArchive = (userData, channel, request, now = Date.now())=>{
    const attempts = readRestartEvidence(userData, channel, now);
    const start = request.selection.start ?? 0;
    const end = request.selection.end ?? now + 1;
    const selected = attempts.filter((attempt)=>{
        if (request.restartId !== undefined && request.restartId !== attempt.restart_id) return false;
        return attempt.requested_at >= start && attempt.requested_at < end;
    });
    if (!selected.length) return undefined;
    const records = selected.map((attempt)=>({
            restart_id: attempt.restart_id,
            attempt_id: attempt.attempt_id,
            upgrade_funnel_id: attempt.upgrade_funnel_id,
            source_version: attempt.source_version,
            source_build: attempt.source_build,
            target_version: attempt.target_version,
            target_build: attempt.target_build,
            requested_at: attempt.requested_at,
            before_quit_at: attempt.before_quit_at,
            will_quit_at: attempt.will_quit_at,
            quit_at: attempt.quit_at,
            still_running_at: attempt.still_running_at,
            failure_at: attempt.failure_at,
            failure: attempt.failure,
            next_launch_at: attempt.next_launch_at,
            actual_version: attempt.actual_version,
            actual_build: attempt.actual_build,
            install_path_matches: attempt.install_path_matches
        }));
    return JSON.stringify({
        version: 1,
        restarts: records
    });
};

;

export { collectRestartJournalArchive };
