import { MAIN_WINDOW_USER_MINIMUM_SIZE } from '../../consts';
import { parseMainWindowSizePreference } from './utils';
import { MAIN_WINDOW_SIZE_PREFERENCE_FILE_NAME } from './consts';
import { size_preference_utils_isFileNotFoundError } from './utils';
import { promises_ } from '../../../../../../../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { DesktopConfiguration } from '../../../../../../../../../configuration/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class ShellMainWindowSizePreference {
    /** Smallest size the user can give the signed-in window. */ get minimum() {
        return MAIN_WINDOW_USER_MINIMUM_SIZE;
    }
    /** The preferred size, legalized to the window's minimum; read once, then cached. */ get() {
        if (this.cached === undefined) {
            this.cached = this.read() ?? null;
        }
        return this.cached ?? undefined;
    }
    /**
   * Records a size the user chose. The cache updates at once; the write is
   * serialized behind earlier ones, and the returned promise settles when it
   * lands and never rejects.
   */ async save(size) {
        const preference = parseMainWindowSizePreference(size, this.minimum);
        if (!preference) {
            return;
        }
        this.cached = preference;
        await this.persist(preference);
    }
    get filePath() {
        return (0,external_node_path_.join)(this.configuration.application.getPath('userData'), MAIN_WINDOW_SIZE_PREFERENCE_FILE_NAME);
    }
    read() {
        try {
            const value = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)(this.filePath, 'utf8'));
            return parseMainWindowSizePreference(value, this.minimum);
        } catch (error) {
            if (!size_preference_utils_isFileNotFoundError(error) && !(error instanceof SyntaxError)) {
                console.warn('[desktop] failed to read the main window size preference', error);
            }
            return undefined;
        }
    }
    async persist(size) {
        const previousWrite = this.pendingWrite;
        const write = this.writeAfter(previousWrite, size);
        this.pendingWrite = write;
        try {
            await write;
        } catch (error) {
            console.warn('[desktop] failed to save the main window size preference', error);
        }
    }
    async writeAfter(previousWrite, size) {
        try {
            await previousWrite;
        } catch  {
        // Continue with the newest size after an older write failed.
        }
        await this.write(size);
    }
    async write(size) {
        const filePath = this.filePath;
        await (0,promises_.mkdir)((0,external_node_path_.dirname)(filePath), {
            recursive: true
        });
        this.temporaryFileSequence += 1;
        const temporaryPath = `${filePath}.${process.pid}.${this.temporaryFileSequence}.tmp`;
        try {
            await (0,promises_.writeFile)(temporaryPath, `${JSON.stringify({
                height: size.height,
                width: size.width
            }, null, 2)}\n`, {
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
], ShellMainWindowSizePreference.prototype, "configuration", void 0);
ShellMainWindowSizePreference = __decorate([
    injectable()
], ShellMainWindowSizePreference);

;

export { ShellMainWindowSizePreference };
