import { STAGED_UPDATE_DISCARD_DIRECTORY } from './consts';
import { isStagedUpdateLog } from './utils';
import { stagedUpdateFailure } from './utils';
import { DesktopDataResetStagedUpdateDirectory } from './modules/directory/index';
import * as external_node_path_ from 'node:path';
import { lstatSync, rmSync, readdirSync, mkdirSync, renameSync } from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';
import { promises as external_original_fs_promises } from 'original-fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class DesktopDataResetStagedUpdate {
    /** Must finish before the first await / Chromium Session or profile deletion. */ prepare() {
        let stage = 'directory';
        try {
            const directory = this.directory.resolve();
            if (!directory) {
                return;
            }
            const discarded = (0,external_node_path_.join)(directory, STAGED_UPDATE_DISCARD_DIRECTORY);
            const discardedStats = lstatSync(discarded, {
                throwIfNoEntry: false
            });
            if (discardedStats && (!discardedStats.isDirectory() || discardedStats.isSymbolicLink())) {
                throw new Error('Invalid discarded update directory.');
            }
            // The Update Owner must have finished native staging. A stale installation
            // request must never reference a bundle that is being moved or deleted.
            stage = 'invalidate';
            rmSync((0,external_node_path_.join)(directory, 'ShipItState.plist'), {
                force: true
            });
            stage = 'isolate';
            for (const entry of readdirSync(directory, {
                withFileTypes: true
            })){
                if (entry.name === STAGED_UPDATE_DISCARD_DIRECTORY || entry.isFile() && isStagedUpdateLog(entry.name)) {
                    continue;
                }
                mkdirSync(discarded, {
                    recursive: true,
                    mode: 448
                });
                // Same-volume rename keeps stale bundles out of the active update paths
                // without recursively traversing ASARs or waiting for cache deletion.
                renameSync((0,external_node_path_.join)(directory, entry.name), (0,external_node_path_.join)(discarded, (0,external_node_crypto_.randomUUID)()));
            }
            this.discardedDirectory = discarded;
        } catch (error) {
            throw new Error('Unable to clear the staged application update.', {
                cause: stagedUpdateFailure(stage, error)
            });
        }
    }
    async clear() {
        this.prepare();
        await this.cleanup();
    }
    /** Only unreachable cache bytes may be deferred; invalidation/isolation cannot. */ async cleanup() {
        const directory = this.discardedDirectory;
        if (!directory) {
            return;
        }
        try {
            // Electron's patched fs treats .asar as a virtual directory. Physical
            // cache removal must use original-fs, without changing process.noAsar.
            await external_original_fs_promises.rm(directory, {
                force: true,
                recursive: true,
                maxRetries: 3
            });
        } catch (error) {
            // The next reset retries this isolated directory. Keep the error useful
            // without leaking filesystem paths, process output, or arbitrary messages.
            console.warn('[desktop] deferred discarded update cleanup', stagedUpdateFailure('cleanup', error));
        }
    }
}
__decorate([
    inject(DesktopDataResetStagedUpdateDirectory),
    __metadata("design:type", typeof DesktopDataResetStagedUpdateDirectory === "undefined" ? Object : DesktopDataResetStagedUpdateDirectory)
], DesktopDataResetStagedUpdate.prototype, "directory", void 0);
DesktopDataResetStagedUpdate = __decorate([
    injectable()
], DesktopDataResetStagedUpdate);

;

export { DesktopDataResetStagedUpdate };
