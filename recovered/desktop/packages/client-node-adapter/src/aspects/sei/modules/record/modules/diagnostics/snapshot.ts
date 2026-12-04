import { recordCapture } from '../../utils';
import { recordJobDurationMs } from '../../utils';



/** Audio and upload facts only: never include file names, audio, transcript text or raw IDs. */ const recordFailureSnapshot = ({ job, run })=>{
    let totalSegments = 0;
    let committedSegments = 0;
    let totalBytes = 0;
    let committedBytes = 0;
    for (const candidate of job.runs){
        for (const segment of candidate.segments){
            totalSegments += 1;
            totalBytes += segment.contentLength;
            if (segment.status === 'committed') {
                committedSegments += 1;
                committedBytes += segment.contentLength;
            }
        }
    }
    const capture = recordCapture(job, run);
    return {
        jobStatus: job.status,
        runCount: job.runs.length,
        persistedDurationMs: recordJobDurationMs(job),
        // Older manifests omit this fact. Unknown must remain distinct from observed silence.
        hasDetectedAudio: job.hasDetectedAudio ?? null,
        totalSegments,
        committedSegments,
        pendingSegments: totalSegments - committedSegments,
        totalBytes,
        committedBytes,
        pendingBytes: totalBytes - committedBytes,
        remoteCaptureCreated: capture.remote !== undefined,
        captureSealed: capture.sealed === true,
        preserveAudio: job.preserveAudio === true
    };
};

;

export { recordFailureSnapshot };
