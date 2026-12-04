import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { promises_ } from '../../../preferences/modules/runtime/index';
import { RecordStore } from '../store/index';
import * as external_electron_ from 'electron';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_fs_namespaceObject from 'node:fs';
import { ZipArchive } from 'archiver';
import * as external_node_stream_promises_namespaceObject from 'node:stream/promises';
import * as external_node_events_ from 'node:events';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';
















class RecordAudioExport {
    async export(job, isCurrent) {
        if (this.exporting) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Conflict, 'An audio export is already in progress.');
        }
        this.exporting = true;
        let temporaryPath;
        try {
            this.assertCurrent(isCurrent);
            if (!job.runs.some((run)=>run.segments.length > 0)) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'No local audio is available to export.');
            }
            const result = await external_electron_.dialog.showSaveDialog({
                defaultPath: `today-recording-${job.startedAtEpochMs}.zip`,
                filters: [
                    {
                        name: 'ZIP',
                        extensions: [
                            'zip'
                        ]
                    }
                ]
            });
            this.assertCurrent(isCurrent);
            if (result.canceled || !result.filePath) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'Audio export was cancelled.');
            }
            temporaryPath = (0,external_node_path_.join)((0,external_node_path_.dirname)(result.filePath), `.today-recording-${(0,external_node_crypto_.randomUUID)()}.tmp`);
            await this.writeArchive(job, temporaryPath, isCurrent);
            this.assertCurrent(isCurrent);
            await (0,promises_.rename)(temporaryPath, result.filePath);
        } catch (error) {
            if (error instanceof interface_error_InterfaceError) {
                throw error;
            }
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'The local audio could not be exported.');
        } finally{
            if (temporaryPath) {
                try {
                    await (0,promises_.rm)(temporaryPath, {
                        force: true
                    });
                } catch  {
                // Cleanup cannot replace the export result or expose a private filesystem path.
                }
            }
            this.exporting = false;
        }
    }
    async writeArchive(job, destination, isCurrent) {
        const output = (0,external_node_fs_namespaceObject.createWriteStream)(destination, {
            flags: 'wx',
            mode: 384
        });
        const archive = new ZipArchive({
            store: true
        });
        const outputClosed = new Promise((resolve)=>{
            output.once('close', resolve);
        });
        archive.on('error', (error)=>{
            output.destroy(error);
        });
        output.on('error', (error)=>{
            archive.destroy(error);
        });
        archive.pipe(output);
        try {
            await Promise.all([
                this.appendSegments(archive, job, isCurrent),
                (0,external_node_stream_promises_namespaceObject.finished)(output)
            ]);
        } catch (error) {
            archive.abort();
            output.destroy();
            await outputClosed;
            throw error;
        }
    }
    async appendSegments(archive, job, isCurrent) {
        for (const [runIndex, run] of job.runs.entries()){
            const segments = [
                ...run.segments
            ].sort((left, right)=>left.sequenceNo - right.sequenceNo);
            for (const segment of segments){
                this.assertCurrent(isCurrent);
                const snapshot = await this.store.readSegmentForUpload(job.sessionId, run.runId, segment);
                this.assertCurrent(isCurrent);
                const extension = segment.contentType === 'audio/ogg' ? 'ogg' : 'flac';
                const name = `run-${String(runIndex + 1).padStart(4, '0')}/segment-${String(segment.sequenceNo + 1).padStart(6, '0')}.${extension}`;
                const appended = (0,external_node_events_.once)(archive, 'entry');
                archive.append(snapshot.bytes, {
                    name
                });
                // Keep at most one verified segment queued while the archive streams to disk.
                await appended;
            }
        }
        this.assertCurrent(isCurrent);
        await archive.finalize();
    }
    assertCurrent(isCurrent) {
        if (!isCurrent()) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Cancelled, 'Audio export was cancelled.');
        }
    }
    constructor(){
        this.exporting = false;
    }
}
__decorate([
    inject(RecordStore),
    __metadata("design:type", typeof RecordStore === "undefined" ? Object : RecordStore)
], RecordAudioExport.prototype, "store", void 0);
RecordAudioExport = __decorate([
    injectable()
], RecordAudioExport);

;

export { RecordAudioExport };
