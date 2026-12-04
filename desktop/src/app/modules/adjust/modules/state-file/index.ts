import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';










class DesktopAdjustStateFile {
    async read(fileName) {
        const filePath = this.resolvePath(fileName);
        let contents;
        try {
            contents = await (0,promises_.readFile)(filePath);
        } catch (error) {
            if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
                return undefined;
            }
            throw error;
        }
        if (contents.length === 0 || contents.length > (/* inlined export .ADJUST_STATE_FILE_MAX_BYTES */131072)) {
            throw new Error('The persisted Adjust state has an invalid size.');
        }
        try {
            return JSON.parse(contents.toString('utf8'));
        } catch (error) {
            throw new Error('The persisted Adjust state is unreadable.', {
                cause: error
            });
        }
    }
    async write(fileName, value) {
        const contents = `${JSON.stringify(value)}\n`;
        if (Buffer.byteLength(contents, 'utf8') > (/* inlined export .ADJUST_STATE_FILE_MAX_BYTES */131072)) {
            throw new Error('The persisted Adjust state is too large.');
        }
        const filePath = this.resolvePath(fileName);
        const directory = (0,external_node_path_.dirname)(filePath);
        this.temporaryFileSequence += 1;
        const temporaryPath = `${filePath}.${process.pid}.${this.temporaryFileSequence}.tmp`;
        await (0,promises_.mkdir)(directory, {
            recursive: true,
            mode: 448
        });
        let committed = false;
        try {
            await (0,promises_.rm)(temporaryPath, {
                force: true
            });
            const file = await (0,promises_.open)(temporaryPath, 'wx', 384);
            try {
                await file.writeFile(contents, 'utf8');
                await file.sync();
            } finally{
                await file.close();
            }
            await (0,promises_.chmod)(temporaryPath, 384);
            (0,external_node_fs_namespaceObject.renameSync)(temporaryPath, filePath);
            committed = true;
        } finally{
            if (!committed) {
                try {
                    await (0,promises_.rm)(temporaryPath, {
                        force: true
                    });
                } catch  {
                // Preserve the original atomic-write failure.
                }
            }
        }
    }
    resolvePath(fileName) {
        if (!/^[a-z0-9-]+\.json$/u.test(fileName)) {
            throw new TypeError('The Adjust state file name is invalid.');
        }
        return (0,external_node_path_.join)((0,external_node_path_.dirname)(this.configuration.current.settingsPath), fileName);
    }
    constructor(){
        this.temporaryFileSequence = 0;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopAdjustStateFile.prototype, "configuration", void 0);
DesktopAdjustStateFile = __decorate([
    injectable()
], DesktopAdjustStateFile);

;

export { DesktopAdjustStateFile };
