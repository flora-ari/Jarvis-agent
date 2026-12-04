import { __decorate } from 'tslib';
import { injectable } from 'inversify';




const RECORD_DIRECTORY_MODE = 448;
const RECORD_FILE_MODE = 384;
class RecordStorePolicy {
    constructor(){
        this.maximumManifestBytes = 8 * 1024 * 1024;
        this.maximumSegmentBytes = 16 * 1024 * 1024;
        this.maximumJobBytes = 12 * 1024 * 1024 * 1024;
        this.maximumSpoolBytes = 30 * 1024 * 1024 * 1024;
        this.maximumJobDurationMs = 24 * 60 * 60 * 1000;
        // Bound aggregate retained audio independently of the per-recording limit.
        this.maximumSpoolDurationMs = 64 * 60 * 60 * 1000;
        this.maximumJobs = 16;
        this.maximumRunsPerJob = 1024;
        // A full day needs 4320 twenty-second segments, plus short tails from paused runs.
        this.maximumSegmentsPerJob = 8192;
        this.jobRetentionMs = 7 * 24 * 60 * 60 * 1000;
        this.staleArtifactRetentionMs = 24 * 60 * 60 * 1000;
    }
}
RecordStorePolicy = __decorate([
    injectable()
], RecordStorePolicy);

;

export { RECORD_DIRECTORY_MODE, RECORD_FILE_MODE, RecordStorePolicy };
