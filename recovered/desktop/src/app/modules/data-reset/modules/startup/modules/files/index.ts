import { ContextedError } from '../../../../../../../../packages/utils/src/error';
import { SINGLE_INSTANCE_FILES } from './consts';
import { containsPath } from './utils';
import { UPDATE_CACHE_CLEANUP_ERROR_CODES } from './consts';
import { DesktopConfiguration } from '../../../../../configuration/index';
import { DesktopDataResetState } from '../../../state/index';
import { DesktopDataResetUpdateCache } from './modules/update-cache/index';
import * as external_node_path_ from 'node:path';
import { existsSync, lstatSync, readdirSync, rmSync } from 'node:fs';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class DesktopDataResetFiles {
    clear() {
        const application = this.configuration.application;
        if (application.isReady()) {
            throw new ContextedError('Local data must be reset before Electron is ready.', {
                startupPhase: 'data_reset_prepare'
            });
        }
        const userData = (0,external_node_path_.resolve)(application.getPath('userData'));
        const sessionData = (0,external_node_path_.resolve)(application.getPath('sessionData'));
        const roots = [
            ...new Set([
                userData,
                sessionData,
                ...this.updateCache.paths
            ])
        ];
        const preserved = [
            (0,external_node_path_.resolve)(this.state.path),
            (0,external_node_path_.resolve)((0,external_node_path_.dirname)(this.configuration.logsConfig.filePath)),
            (0,external_node_path_.resolve)(application.getPath('logs')),
            (0,external_node_path_.join)(userData, 'audios'),
            ...SINGLE_INSTANCE_FILES.map((name)=>(0,external_node_path_.join)(userData, name))
        ];
        const forbidden = new Set([
            (0,external_node_path_.resolve)(application.getPath('home')),
            (0,external_node_path_.resolve)(application.getPath('appData')),
            (0,external_node_path_.resolve)(application.getAppPath())
        ]);
        // Validate every root before deleting anything. Only app-owned directories may
        // be removed; a symlink at a root must never redirect the recursive traversal.
        for (const root of roots){
            const context = {
                startupPhase: 'data_reset_prepare',
                resetOperation: 'validate_root',
                resetPathKind: this.pathKind(root, userData, sessionData)
            };
            let unsafe;
            try {
                unsafe = root === (0,external_node_path_.parse)(root).root || forbidden.has(root) || [
                    ...forbidden
                ].some((path)=>containsPath(root, path)) || existsSync(root) && (!lstatSync(root).isDirectory() || lstatSync(root).isSymbolicLink()) || preserved.some((path)=>containsPath(path, root));
            } catch (cause) {
                throw new ContextedError('The local data directory could not be inspected.', context, {
                    cause
                });
            }
            if (unsafe) {
                throw new ContextedError('The local data directory is unsafe to reset.', context);
            }
        }
        for (const root of roots){
            const resetPathKind = this.pathKind(root, userData, sessionData);
            const optionalCache = resetPathKind === 'update_cache' && ![
                userData,
                sessionData
            ].some((profile)=>containsPath(root, profile) || containsPath(profile, root));
            try {
                this.clearDirectory(root, preserved, resetPathKind);
            } catch (error) {
                if (!optionalCache || !this.deferUpdateCacheCleanup(error)) {
                    throw error;
                }
            }
        }
    }
    deferUpdateCacheCleanup(error) {
        if (!(error instanceof ContextedError)) {
            return false;
        }
        const { startupPhase, resetOperation, resetPathKind } = error.context;
        if (startupPhase !== 'data_reset_remove' || resetPathKind !== 'update_cache' || resetOperation !== 'read_directory' && resetOperation !== 'remove_entry') {
            return false;
        }
        try {
            const cause = error.cause;
            const code = cause !== null && typeof cause === 'object' ? Object.getOwnPropertyDescriptor(cause, 'code')?.value : undefined;
            console.warn('[desktop] deferred updater cache cleanup', {
                resetOperation,
                resetPathKind,
                ...typeof code === 'string' && UPDATE_CACHE_CLEANUP_ERROR_CODES.has(code) ? {
                    code
                } : {}
            });
        } catch  {
        // Optional cache diagnostics must not block a completed profile reset.
        }
        return true;
    }
    pathKind(root, userData, sessionData) {
        return root === userData ? 'user_data' : root === sessionData ? 'session_data' : 'update_cache';
    }
    readDirectory(directory, resetPathKind) {
        try {
            return readdirSync(directory, {
                withFileTypes: true
            });
        } catch (cause) {
            throw new ContextedError('The local data directory could not be read.', {
                startupPhase: 'data_reset_remove',
                resetOperation: 'read_directory',
                resetPathKind
            }, {
                cause
            });
        }
    }
    clearDirectory(directory, preserved, resetPathKind) {
        if (!existsSync(directory)) {
            return;
        }
        for (const entry of this.readDirectory(directory, resetPathKind)){
            const path = (0,external_node_path_.join)(directory, entry.name);
            if (preserved.includes(path)) {
                continue;
            }
            if (preserved.some((keptPath)=>containsPath(path, keptPath))) {
                if (!entry.isDirectory() || entry.isSymbolicLink()) {
                    throw new ContextedError('The local log directory is unsafe to preserve.', {
                        startupPhase: 'data_reset_remove',
                        resetOperation: 'validate_root',
                        resetPathKind
                    });
                }
                this.clearDirectory(path, preserved, resetPathKind);
                continue;
            }
            try {
                rmSync(path, {
                    force: true,
                    recursive: true,
                    maxRetries: 3
                });
            } catch (cause) {
                throw new ContextedError('The local data could not be removed.', {
                    startupPhase: 'data_reset_remove',
                    resetOperation: 'remove_entry',
                    resetPathKind
                }, {
                    cause
                });
            }
        }
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopDataResetFiles.prototype, "configuration", void 0);
__decorate([
    inject(DesktopDataResetState),
    __metadata("design:type", typeof DesktopDataResetState === "undefined" ? Object : DesktopDataResetState)
], DesktopDataResetFiles.prototype, "state", void 0);
__decorate([
    inject(DesktopDataResetUpdateCache),
    __metadata("design:type", typeof DesktopDataResetUpdateCache === "undefined" ? Object : DesktopDataResetUpdateCache)
], DesktopDataResetFiles.prototype, "updateCache", void 0);
DesktopDataResetFiles = __decorate([
    injectable()
], DesktopDataResetFiles);

;

export { DesktopDataResetFiles };
