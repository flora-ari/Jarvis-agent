import { resolveAvailableVersion } from './utils';
import { resolveTargetPackageBytes } from './utils';
import { main } from '../disk-space-preflight/index';
import { promises_ } from '../../../preferences/modules/runtime/index';
import { resolveMacShipItDirectory } from '../funnel/macos';
import { resolveElectronUpdatePackageMetadata } from './utils';
import { resolveDownloadProgress } from './utils';
import { ElectronUpdateNativeStage } from './modules/native-stage/index';
import * as external_electron_ from 'electron';
import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_os_namespaceObject from 'node:os';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















class ElectronUpdateProvider {
    getVersionInfo() {
        const version = external_electron_.app.getVersion();
        const { build } = this.resolveMetadata();
        return {
            build: build ?? version,
            version
        };
    }
    isSupported() {
        const supportedPlatform = process.platform === 'darwin' || process.platform === 'win32' || process.platform === 'linux' && this.isAppImageRuntime();
        return external_electron_.app.isPackaged && supportedPlatform && this.resolveMetadata().updateEnabled;
    }
    start(callbacks) {
        if (this.started || this.dataResetRequested) {
            return;
        }
        const updater = this.resolveUpdater();
        this.callbacks = callbacks;
        this.started = true;
        try {
            this.nativeStage.start();
            updater.autoDownload = false;
            updater.autoInstallOnAppQuit = true;
            updater.autoRunAppAfterInstall = true;
            updater.allowDowngrade = false;
            updater.todayOnDownloadRetry = this.onDownloadRetry;
            if (process.platform === 'win32') {
                ;
                updater.verifyUpdateCodeSignature = async ()=>null;
            }
            updater.on('checking-for-update', this.onCheckingForUpdate);
            updater.on('update-available', this.onUpdateAvailable);
            updater.on('download-progress', this.onDownloadProgress);
            updater.on('update-not-available', this.onUpdateNotAvailable);
            updater.on('update-cancelled', this.onUpdateCancelled);
            updater.on('update-downloaded', this.onUpdateDownloaded);
            updater.on('error', this.onError);
        } catch (error) {
            try {
                this.stop();
            } catch (cleanupError) {
                throw new AggregateError([
                    error,
                    cleanupError
                ], 'Failed to initialize the update provider.');
            }
            throw error;
        }
    }
    stop(forDataReset = false) {
        const updater = this.updater;
        this.callbacks = undefined;
        if (forDataReset) {
            this.dataResetRequested = true;
            if (updater) {
                updater.autoInstallOnAppQuit = false;
            }
            this.downloadCancellation?.cancel();
        }
        if (!this.started) {
            if (forDataReset) {
                return this.nativeStage.waitForIdle();
            }
            return;
        }
        const errors = [];
        try {
            this.nativeStage.stop();
        } catch (error) {
            errors.push(error);
        }
        if (updater) {
            errors.push(...this.detachListeners(updater));
        }
        if (errors.length === 1) {
            throw errors[0];
        }
        if (errors.length > 1) {
            throw new AggregateError(errors, 'Failed to stop the Electron update provider.');
        }
        this.started = false;
        if (forDataReset) {
            return this.nativeStage.waitForIdle();
        }
    }
    async checkForUpdates() {
        if (this.dataResetRequested) {
            return null;
        }
        if (this.pendingCleanupNeeded) {
            await this.resetAfterInstallFailure();
            if (this.dataResetRequested) {
                return null;
            }
        }
        const result = await this.resolveUpdater().checkForUpdates();
        if (!result || this.dataResetRequested) {
            return null;
        }
        if (!result.isUpdateAvailable) {
            return {
                updateAvailable: false
            };
        }
        const availableUpdate = resolveAvailableVersion(result.updateInfo);
        const targetPackageBytes = resolveTargetPackageBytes(result.updateInfo);
        return {
            availableUpdate,
            ...targetPackageBytes === undefined ? {} : {
                targetPackageBytes
            },
            updateAvailable: true
        };
    }
    async downloadUpdate() {
        if (this.dataResetRequested) {
            return;
        }
        if (this.pendingCleanupNeeded) {
            await this.resetAfterInstallFailure();
            if (this.dataResetRequested) {
                return;
            }
        }
        if (process.platform === 'darwin') {
            this.preflightMacInstallation();
        }
        const cancellation = new main.CancellationToken();
        this.downloadCancellation = cancellation;
        try {
            await this.resolveUpdater().downloadUpdate(cancellation);
            this.restoreAutomaticInstallAfterDownload();
        } finally{
            if (this.downloadCancellation === cancellation) {
                this.downloadCancellation = undefined;
            }
        }
    }
    async resetAfterInstallFailure() {
        if (process.platform !== 'win32' && process.platform !== 'darwin') {
            return;
        }
        const updater = this.updater;
        if (!updater) {
            return;
        }
        updater.autoInstallOnAppQuit = false;
        this.autoInstallSuspendedAfterFailure = true;
        this.pendingCleanupNeeded = true;
        const recovery = updater;
        const helper = recovery.downloadedUpdateHelper;
        recovery.quitAndInstallCalled = false;
        recovery.updateInfoAndProvider = null;
        recovery.todayDownloadedInstall = undefined;
        if (process.platform === 'darwin') {
            recovery.squirrelDownloadedUpdate = false;
            recovery.todayPendingSquirrelInstall = undefined;
            recovery.todaySquirrelInstall = undefined;
            try {
                recovery.clearPendingMacQuitAndInstall?.();
            } catch  {
            // Best-effort listener cleanup during recovery.
            }
            try {
                recovery.closeServerIfExists?.();
            } catch  {
            // Best-effort local proxy shutdown during recovery.
            }
            this.nativeStage.clearRestartObserver();
            await this.cleanupUserOwnedMacShipItState();
        }
        if (helper) {
            const pendingDirectory = helper.cacheDirForPendingUpdate;
            if (!(0,external_node_path_.isAbsolute)(helper.cacheDir) || !(0,external_node_path_.isAbsolute)(pendingDirectory) || (0,external_node_path_.resolve)(pendingDirectory) !== (0,external_node_path_.resolve)((0,external_node_path_.join)(helper.cacheDir, 'pending'))) {
                throw new Error('The updater pending cache directory is invalid.');
            }
            await helper.clear();
            // clear() swallows disk errors in electron-updater 6.8.9. Explicit removal
            // and verification prevent the next check from reusing a broken installer.
            // Leave the cache root's current installer and blockmap untouched.
            await (0,promises_.rm)(pendingDirectory, {
                force: true,
                recursive: true
            });
            try {
                await (0,promises_.lstat)(pendingDirectory);
            } catch (error) {
                if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
                    recovery.downloadedUpdateHelper = null;
                    this.pendingCleanupNeeded = false;
                    return;
                }
                throw error;
            }
            throw new Error('The updater pending cache directory still exists after cleanup.');
        }
        recovery.downloadedUpdateHelper = null;
        this.pendingCleanupNeeded = false;
    }
    setInstallHandoff(prepare) {
        try {
            this.resolveUpdater().todayPrepareInstall = process.platform === 'darwin' && prepare ? ()=>{
                // The same updater hook runs on ordinary application quit. Only label
                // preparation that actually runs on the explicit quitAndInstall stack.
                try {
                    this.explicitMacPrepare?.('install_prepared_at');
                } catch  {
                // A diagnostic callback cannot consume the existing funnel handoff.
                }
                return prepare();
            } : prepare;
        } catch  {
        // Telemetry must never interrupt update execution.
        }
    }
    async quitAndInstall(observeMacRestart) {
        if (this.dataResetRequested) {
            return;
        }
        if (process.platform === 'win32') {
            const updater = this.resolveUpdater();
            this.preflightWindowsInstaller(updater);
            updater.quitAndInstall(true, true);
            return;
        }
        if (process.platform === 'darwin') {
            this.preflightMacInstallation();
        }
        if (process.platform === 'darwin' && observeMacRestart) {
            this.nativeStage.observeExplicitRestart(observeMacRestart);
            this.explicitMacPrepare = observeMacRestart;
            try {
                this.resolveUpdater().quitAndInstall();
            } catch (error) {
                this.nativeStage.clearRestartObserver();
                throw error;
            } finally{
                this.explicitMacPrepare = undefined;
            }
            return;
        }
        this.resolveUpdater().quitAndInstall();
    }
    preflightMacInstallation(execPath = process.execPath) {
        if (execPath.includes('/AppTranslocation/')) {
            throw Object.assign(new Error('Application is running under macOS App Translocation and must be moved to Applications before updating.'), {
                code: 'ERR_UPDATER_MAC_APP_TRANSLOCATION'
            });
        }
        const bundlePath = resolveMacAppBundlePath(execPath);
        if (bundlePath && bundlePath.startsWith('/Volumes/')) {
            try {
                (0,external_node_fs_namespaceObject.accessSync)(bundlePath, external_node_fs_namespaceObject.constants.W_OK);
            } catch (error) {
                const code = error.code;
                if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM') {
                    throw Object.assign(new Error('Application is running from a read-only volume and must be moved to Applications before updating.'), {
                        code: 'ERR_UPDATER_MAC_READONLY_VOLUME'
                    });
                }
            }
        }
    }
    async cleanupUserOwnedMacShipItState() {
        try {
            const uid = process.getuid?.();
            if (uid === undefined) {
                return;
            }
            const shipItDirectory = resolveMacShipItDirectory(process.execPath, (0,external_node_os_namespaceObject.homedir)());
            if (!shipItDirectory) {
                return;
            }
            const directoryState = await (0,promises_.lstat)(shipItDirectory);
            if (!directoryState.isDirectory() || directoryState.isSymbolicLink()) {
                return;
            }
            const statePath = (0,external_node_path_.join)(shipItDirectory, 'ShipItState.plist');
            const fileState = await (0,promises_.lstat)(statePath);
            // Never delete symlinks or root-owned files (which require elevated recovery);
            // clearing stale user-owned requests resolves "Could not read update request" loops.
            if (!fileState.isFile() || fileState.isSymbolicLink() || fileState.uid !== uid) {
                return;
            }
            await (0,promises_.rm)(statePath, {
                force: true
            });
        } catch  {
        // Missing, inaccessible, or root-owned ShipIt state must not fail provider recovery.
        }
    }
    preflightWindowsInstaller(updater) {
        const installerPath = updater.installerPath;
        let diagnostic = {
            stage: 'preflight',
            installer_role: 'downloaded_installer',
            ...typeof installerPath === 'string' ? {
                installer_path_hash: (0,external_node_crypto_.createHash)('sha256').update(installerPath).digest('hex')
            } : {}
        };
        this.publishInstallDiagnostic(diagnostic);
        try {
            if (typeof installerPath !== 'string' || !(0,external_node_path_.isAbsolute)(installerPath)) {
                throw Object.assign(new Error('The downloaded installer path is unavailable.'), {
                    code: 'ERR_UPDATER_INSTALLER_MISSING'
                });
            }
            const stat = (0,external_node_fs_namespaceObject.lstatSync)(installerPath);
            diagnostic = {
                ...diagnostic,
                installer_exists: true,
                installer_size: stat.size,
                installer_regular_file: stat.isFile()
            };
            if (!stat.isFile() || stat.size === 0) {
                this.publishInstallDiagnostic(diagnostic);
                throw Object.assign(new Error('The downloaded installer is not a nonempty regular file.'), {
                    code: 'ERR_UPDATER_INSTALLER_INVALID'
                });
            }
            const file = (0,external_node_fs_namespaceObject.openSync)(installerPath, 'r');
            try {
                const header = Buffer.alloc(64);
                const signature = Buffer.alloc(4);
                const headerBytes = (0,external_node_fs_namespaceObject.readSync)(file, header, 0, header.length, 0);
                const peOffset = header.readUInt32LE(60);
                if (headerBytes !== header.length || header.readUInt16LE(0) !== 0x5a4d || peOffset < header.length || peOffset > stat.size - 24 || (0,external_node_fs_namespaceObject.readSync)(file, signature, 0, signature.length, peOffset) !== signature.length || signature.readUInt32LE(0) !== 0x00004550) {
                    throw Object.assign(new Error('The downloaded installer has an invalid Windows executable header.'), {
                        code: 'ERR_UPDATER_INSTALLER_INVALID_PE'
                    });
                }
            } finally{
                (0,external_node_fs_namespaceObject.closeSync)(file);
            }
            this.publishInstallDiagnostic({
                ...diagnostic,
                stage: 'preflight-passed'
            });
        } catch (error) {
            this.publishInstallDiagnostic({
                ...diagnostic,
                stage: 'preflight',
                error
            });
            throw error;
        }
    }
    async publishInstallDiagnostic(diagnostic) {
        try {
            await this.callbacks?.onInstallDiagnostic?.(diagnostic);
        } catch  {
        // An observer cannot change whether a real installer handoff succeeds.
        }
    }
    isAppImageRuntime() {
        const appImage = process.env['APPIMAGE'];
        if (!appImage || !(0,external_node_path_.isAbsolute)(appImage) || appImage.includes('\0') || process.env['SNAP']) {
            return false;
        }
        try {
            // electron-updater selects a system package installer when this marker exists.
            // An inherited APPIMAGE variable must never enable deb/rpm/pacman installation.
            const packageTypePath = (0,external_node_path_.join)(process.resourcesPath, 'package-type');
            if ((0,external_node_fs_namespaceObject.existsSync)(packageTypePath)) {
                return false;
            }
            return (0,external_node_fs_namespaceObject.statSync)(appImage).isFile();
        } catch  {
            return false;
        }
    }
    restoreAutomaticInstallAfterDownload() {
        if (this.autoInstallSuspendedAfterFailure && !this.pendingCleanupNeeded && !this.dataResetRequested) {
            this.resolveUpdater().autoInstallOnAppQuit = true;
            this.autoInstallSuspendedAfterFailure = false;
        }
    }
    resolveUpdater() {
        if (this.updater) {
            return this.updater;
        }
        const updater = main.autoUpdater;
        // An absent build must fail the check rather than restore SemVer precedence.
        updater.todayCurrentBuild = this.resolveMetadata().build ?? '';
        this.updater = updater;
        return updater;
    }
    resolveMetadata() {
        if (this.metadataResolved) {
            return this.metadata ?? {
                updateEnabled: false
            };
        }
        this.metadataResolved = true;
        try {
            const packageMetadata = JSON.parse((0,external_node_fs_namespaceObject.readFileSync)((0,external_node_path_.join)(external_electron_.app.getAppPath(), 'package.json'), 'utf8'));
            this.metadata = resolveElectronUpdatePackageMetadata(packageMetadata);
        } catch  {
            this.metadata = {
                updateEnabled: false
            };
        }
        return this.metadata;
    }
    detachListeners(updater) {
        const errors = [];
        if (updater.todayOnDownloadRetry === this.onDownloadRetry) {
            updater.todayOnDownloadRetry = undefined;
        }
        const detach = (operation)=>{
            try {
                operation();
            } catch (error) {
                errors.push(error);
            }
        };
        detach(()=>{
            updater.off('checking-for-update', this.onCheckingForUpdate);
        });
        detach(()=>{
            updater.off('update-available', this.onUpdateAvailable);
        });
        detach(()=>{
            updater.off('download-progress', this.onDownloadProgress);
        });
        detach(()=>{
            updater.off('update-not-available', this.onUpdateNotAvailable);
        });
        detach(()=>{
            updater.off('update-cancelled', this.onUpdateCancelled);
        });
        detach(()=>{
            updater.off('update-downloaded', this.onUpdateDownloaded);
        });
        detach(()=>{
            updater.off('error', this.onError);
        });
        return errors;
    }
    constructor(){
        this.dataResetRequested = false;
        this.metadataResolved = false;
        this.pendingCleanupNeeded = false;
        this.autoInstallSuspendedAfterFailure = false;
        this.started = false;
        this.onCheckingForUpdate = ()=>{
            this.callbacks?.onChecking();
        };
        this.onUpdateAvailable = (info)=>{
            this.callbacks?.onAvailable(resolveAvailableVersion(info));
        };
        this.onDownloadProgress = (info)=>{
            this.callbacks?.onProgress(resolveDownloadProgress(info));
        };
        this.onUpdateNotAvailable = ()=>{
            this.callbacks?.onNotAvailable();
        };
        this.onUpdateCancelled = ()=>{
            this.callbacks?.onCancelled();
        };
        this.onUpdateDownloaded = ()=>{
            if (!this.dataResetRequested) {
                this.restoreAutomaticInstallAfterDownload();
                const recovery = this.updater;
                // Patched MacUpdater waits for Squirrel's native update-downloaded event before
                // emitting this; only expect a later native stage if Squirrel has not staged yet.
                if (recovery?.squirrelDownloadedUpdate !== true) {
                    this.nativeStage.expectStage();
                }
            }
        };
        this.onError = (error)=>{
            this.callbacks?.onError(error);
        };
        this.onDownloadRetry = (retry)=>{
            this.callbacks?.onDownloadRetry?.(retry);
        };
    }
}
__decorate([
    inject(ElectronUpdateNativeStage),
    __metadata("design:type", typeof ElectronUpdateNativeStage === "undefined" ? Object : ElectronUpdateNativeStage)
], ElectronUpdateProvider.prototype, "nativeStage", void 0);
ElectronUpdateProvider = __decorate([
    injectable()
], ElectronUpdateProvider);
const resolveMacAppBundlePath = (execPath)=>{
    if (!execPath || !(0,external_node_path_.isAbsolute)(execPath)) {
        return undefined;
    }
    let current = execPath;
    for(let depth = 0; depth < 8; depth += 1){
        if (current.endsWith('.app')) {
            return current;
        }
        const parent = (0,external_node_path_.dirname)(current);
        if (parent === current) {
            break;
        }
        current = parent;
    }
    return undefined;
};

;

export { ElectronUpdateProvider, resolveMacAppBundlePath };
