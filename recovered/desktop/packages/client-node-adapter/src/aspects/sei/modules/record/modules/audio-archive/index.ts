import { audioArchiveTimestamp } from './utils';
import { createAudioArchiveHeader } from './utils';
import { promises_ } from '../../../preferences/modules/runtime/index';
import { isAudioArchiveFileName } from './utils';
import { PreferencesShellService } from '../../../preferences/index';
import { RecordAudioArchiveRetention } from './modules/retention/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class RecordAudioArchive {
    async create(sessionId, startedAtEpochMs) {
        const timestamp = audioArchiveTimestamp(startedAtEpochMs);
        const header = createAudioArchiveHeader(sessionId);
        const directoryPath = await this.ensureDirectory();
        for(let attempt = 0; attempt < (/* inlined export .AUDIO_ARCHIVE_MAXIMUM_NAME_ATTEMPTS */100000); attempt += 1){
            const suffix = attempt === 0 ? '' : `-${attempt}`;
            const path = (0,external_node_path_.join)(directoryPath, `${timestamp}${suffix}.wav`);
            const noFollow = process.platform === 'win32' ? 0 : external_node_fs_namespaceObject.constants.O_NOFOLLOW;
            let handle;
            try {
                handle = await (0,promises_.open)(path, external_node_fs_namespaceObject.constants.O_CREAT | external_node_fs_namespaceObject.constants.O_EXCL | external_node_fs_namespaceObject.constants.O_WRONLY | noFollow, (/* inlined export .AUDIO_ARCHIVE_FILE_MODE */384));
            } catch (error) {
                if (this.hasErrorCode(error, 'EEXIST')) {
                    continue;
                }
                throw error;
            }
            try {
                await handle.writeFile(header);
                await handle.sync();
            } finally{
                await handle.close();
            }
            await this.syncDirectory(directoryPath);
            this.retention.schedule(directoryPath, Date.now());
            return path;
        }
        throw new Error('The recording archive file name could not be allocated.');
    }
    async resolve(fileName) {
        if (!isAudioArchiveFileName(fileName)) {
            throw new Error('The recording archive file name is invalid.');
        }
        const directoryPath = this.directoryPath;
        this.assertDirectory(await (0,promises_.lstat)(directoryPath));
        return (0,external_node_path_.join)(await (0,promises_.realpath)(directoryPath), fileName);
    }
    get directoryPath() {
        return (0,external_node_path_.join)((0,external_node_path_.dirname)(this.preferences.settingsPath), (/* inlined export .AUDIO_ARCHIVE_DIRECTORY_NAME */"audios"));
    }
    async ensureDirectory() {
        const path = this.directoryPath;
        const parent = (0,external_node_path_.dirname)(path);
        await (0,promises_.mkdir)(parent, {
            recursive: true
        });
        let created = false;
        try {
            await (0,promises_.mkdir)(path, {
                mode: (/* inlined export .AUDIO_ARCHIVE_DIRECTORY_MODE */448)
            });
            created = true;
        } catch (error) {
            if (!this.hasErrorCode(error, 'EEXIST')) {
                throw error;
            }
        }
        const stats = await (0,promises_.lstat)(path);
        this.assertDirectory(stats);
        if (process.platform !== 'win32') {
            await (0,promises_.chmod)(path, (/* inlined export .AUDIO_ARCHIVE_DIRECTORY_MODE */448));
        }
        if (created) {
            await this.syncDirectory(await (0,promises_.realpath)(parent));
        }
        return await (0,promises_.realpath)(path);
    }
    assertDirectory(stats) {
        if (stats.isSymbolicLink() || !stats.isDirectory()) {
            throw new Error('The recording archive root must be a real directory.');
        }
        if (typeof process.getuid === 'function' && stats.uid !== process.getuid()) {
            throw new Error('The recording archive root must belong to the current user.');
        }
    }
    async syncDirectory(path) {
        if (process.platform === 'win32') {
            return;
        }
        const directory = await (0,promises_.open)(path, external_node_fs_namespaceObject.constants.O_RDONLY | external_node_fs_namespaceObject.constants.O_NOFOLLOW);
        try {
            await directory.sync();
        } finally{
            await directory.close();
        }
    }
    hasErrorCode(error, code) {
        return typeof error === 'object' && error !== null && Reflect.get(error, 'code') === code;
    }
}
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof PreferencesShellService === "undefined" ? Object : PreferencesShellService)
], RecordAudioArchive.prototype, "preferences", void 0);
__decorate([
    inject(RecordAudioArchiveRetention),
    __metadata("design:type", typeof RecordAudioArchiveRetention === "undefined" ? Object : RecordAudioArchiveRetention)
], RecordAudioArchive.prototype, "retention", void 0);
RecordAudioArchive = __decorate([
    injectable()
], RecordAudioArchive);

;

export { RecordAudioArchive };
