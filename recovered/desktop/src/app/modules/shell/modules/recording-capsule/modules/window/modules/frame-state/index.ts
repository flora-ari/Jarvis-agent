import { recordingCapsuleFrameFitsWorkArea } from './utils';
import { isRecordingCapsuleFrame } from './utils';
import { RECORDING_CAPSULE_FRAME_STATE_FILE_NAME } from './consts';
import { promises_ } from '../../../../../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { modules_frame_state_utils_isFileNotFoundError } from './utils';
import { DesktopConfiguration } from '../../../../../../../configuration/index';
import * as external_electron_ from 'electron';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class RecordingCapsuleFrameState {
    async restore(defaultBounds) {
        try {
            await this.pendingWrite;
        } catch  {
        // An unsuccessful save must not prevent reading the last valid frame.
        }
        const savedFrame = await this.read();
        if (savedFrame && external_electron_.screen.getAllDisplays().some((display)=>recordingCapsuleFrameFitsWorkArea(savedFrame, display.workArea))) {
            return savedFrame;
        }
        return {
            ...defaultBounds
        };
    }
    async save(bounds) {
        if (!isRecordingCapsuleFrame(bounds)) {
            throw new TypeError('Invalid Recording capsule window frame');
        }
        const frame = {
            height: bounds.height,
            width: bounds.width,
            x: bounds.x,
            y: bounds.y
        };
        const pendingWrite = this.writeAfter(this.pendingWrite, frame);
        this.pendingWrite = pendingWrite;
        await pendingWrite;
    }
    get filePath() {
        return (0,external_node_path_.join)(this.configuration.application.getPath('userData'), RECORDING_CAPSULE_FRAME_STATE_FILE_NAME);
    }
    async read() {
        try {
            const contents = await (0,promises_.readFile)(this.filePath, 'utf8');
            const value = JSON.parse(contents);
            if (!isRecordingCapsuleFrame(value)) {
                return undefined;
            }
            return {
                height: value.height,
                width: value.width,
                x: value.x,
                y: value.y
            };
        } catch (error) {
            if (modules_frame_state_utils_isFileNotFoundError(error) || error instanceof SyntaxError) {
                return undefined;
            }
            throw error;
        }
    }
    async writeAfter(previousWrite, bounds) {
        try {
            await previousWrite;
        } catch  {
        // Continue with the newest frame after an older write failed.
        }
        await this.write(bounds);
    }
    async write(bounds) {
        const filePath = this.filePath;
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(filePath), {
            recursive: true
        });
        this.temporaryFileSequence += 1;
        const temporaryPath = `${filePath}.${process.pid}.${this.temporaryFileSequence}.tmp`;
        try {
            await (0,promises_.writeFile)(temporaryPath, `${JSON.stringify(bounds, null, 2)}\n`, {
                encoding: 'utf8',
                mode: 384
            });
            await (0,promises_.rename)(temporaryPath, filePath);
        } catch (error) {
            try {
                await (0,promises_.rm)(temporaryPath, {
                    force: true
                });
            } catch  {
            // Preserve the primary persistence failure.
            }
            throw error;
        }
    }
    constructor(){
        this.pendingWrite = Promise.resolve();
        this.temporaryFileSequence = 0;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], RecordingCapsuleFrameState.prototype, "configuration", void 0);
RecordingCapsuleFrameState = __decorate([
    injectable()
], RecordingCapsuleFrameState);

;

export { RecordingCapsuleFrameState };
