import { promises_ } from '../../../preferences/modules/runtime/index';
import * as external_node_path_ from 'node:path';
import * as external_node_os_namespaceObject from 'node:os';
import * as __wp_4580 from 'electron-updater';





const ERR_UPDATER_DISK_SPACE_INSUFFICIENT = 'ERR_UPDATER_DISK_SPACE_INSUFFICIENT';
const DEFAULT_DISK_SPACE_PREFLIGHT_TIMEOUT_MS = 1500;
const MIB = 1024 * 1024;
const MAX_ANCESTOR_HOPS = 16;
const MIN_DOWNLOAD_SPACE_BYTES = 256 * MIB;
const MIN_INSTALL_SPACE_BYTES = 512 * MIB;
const MIN_LINUX_INSTALL_SPACE_BYTES = 256 * MIB;
const DOWNLOAD_SAFETY_MARGIN_BYTES = 32 * MIB;
const MIN_WINDOWS_STAGING_ARCHIVE_BYTES = 192 * MIB;
const DEFAULT_WINDOWS_STAGING_ARCHIVE_BYTES = 224 * MIB;
const WINDOWS_RECLAIMABLE_FLOOR_BYTES = 192 * MIB;
const GUID_DIRECTORY_PATTERN = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu;
const disk_space_preflight_errorCode = (error)=>{
    if (error !== null && typeof error === 'object' && 'code' in error) {
        const code = error.code;
        return typeof code === 'string' ? code : undefined;
    }
    return undefined;
};
const normalizePositiveBytes = (value)=>{
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        return undefined;
    }
    return Math.ceil(value);
};
const windowsDriveKey = (targetPath)=>{
    const match = /^([A-Za-z]:)(?:[\\/]|$)/u.exec(targetPath);
    return match ? `drive:${match[1].toUpperCase()}` : undefined;
};
const isMissingEntryError = (error)=>{
    const code = disk_space_preflight_errorCode(error);
    return code === 'ENOENT' || code === 'ENOTDIR';
};
const resolvePathForPlatform = (targetPath, platform)=>{
    if (typeof targetPath !== 'string') {
        return undefined;
    }
    const trimmed = targetPath.trim();
    if (!trimmed) {
        return undefined;
    }
    if (platform === 'win32') {
        if (/^[A-Za-z]:[\\/]/u.test(trimmed) || trimmed.startsWith('\\\\')) {
            return trimmed;
        }
        return (0,external_node_path_.isAbsolute)(trimmed) ? trimmed : undefined;
    }
    return (0,external_node_path_.isAbsolute)(trimmed) ? (0,external_node_path_.resolve)(trimmed) : undefined;
};
const parentDirectoryForPlatform = (targetPath, platform)=>{
    if (platform === 'win32') {
        const normalized = targetPath.replace(/[\\/]+$/u, '');
        if (/^[A-Za-z]:$/u.test(normalized)) {
            return `${normalized}\\`;
        }
        const lastSeparator = Math.max(normalized.lastIndexOf('\\'), normalized.lastIndexOf('/'));
        if (lastSeparator <= 0) {
            return targetPath;
        }
        if (lastSeparator === 2 && normalized[1] === ':') {
            return `${normalized.slice(0, 2)}\\`;
        }
        return normalized.slice(0, lastSeparator);
    }
    return (0,external_node_path_.dirname)(targetPath);
};
const resolveDefaultCacheDirectory = (getTempPath, platform = process.platform, env = process.env)=>{
    if (platform === 'win32') {
        const localAppData = env['LOCALAPPDATA']?.trim();
        if (localAppData) {
            return localAppData;
        }
    }
    try {
        const electronTemp = getTempPath?.();
        if (typeof electronTemp === 'string' && electronTemp.trim().length > 0) {
            return electronTemp.trim();
        }
    } catch  {
    // Fall back to OS temp directory when Electron paths are unavailable.
    }
    try {
        const osTemp = (0,external_node_os_namespaceObject.tmpdir)();
        return osTemp.trim().length > 0 ? osTemp.trim() : undefined;
    } catch  {
        return undefined;
    }
};
const formatDiskSpaceErrorMessage = (requiredBytes, availableBytes)=>{
    if (typeof requiredBytes === 'number' && Number.isFinite(requiredBytes) && requiredBytes > 0 && typeof availableBytes === 'number' && Number.isFinite(availableBytes) && availableBytes >= 0) {
        const requiredMb = Math.max(1, Math.ceil(requiredBytes / MIB));
        const availableMb = Math.max(0, Math.floor(availableBytes / MIB));
        return `Not enough disk space to update Today (about ${requiredMb} MB required, ${availableMb} MB available). Free up disk space and try again.`;
    }
    return 'Not enough disk space to update Today. Free up disk space and try again.';
};
const createDiskSpacePreflightError = (result)=>{
    return Object.assign(new Error(formatDiskSpaceErrorMessage(result.requiredBytes, result.availableBytes)), {
        availableBytes: result.availableBytes,
        code: ERR_UPDATER_DISK_SPACE_INSUFFICIENT,
        requiredBytes: result.requiredBytes,
        role: result.role
    });
};
const probeTarget = async (targetPath, platform, statfsFn, statFn)=>{
    let current = targetPath;
    for(let hop = 0; hop <= MAX_ANCESTOR_HOPS; hop += 1){
        try {
            const stats = await statfsFn(current);
            if (!stats || typeof stats.bsize !== 'number' || typeof stats.bavail !== 'number' || !Number.isFinite(stats.bsize) || !Number.isFinite(stats.bavail) || stats.bsize <= 0 || stats.bavail < 0) {
                return {
                    ok: false,
                    reason: 'invalid_stats'
                };
            }
            const availableBytes = stats.bsize * stats.bavail;
            if (!Number.isFinite(availableBytes) || availableBytes < 0) {
                return {
                    ok: false,
                    reason: 'invalid_stats'
                };
            }
            let volumeKey = platform === 'win32' ? windowsDriveKey(current) : undefined;
            if (!volumeKey) {
                try {
                    const entryStat = await statFn(current);
                    if (typeof entryStat?.dev === 'number' || typeof entryStat?.dev === 'bigint') {
                        volumeKey = `dev:${String(entryStat.dev)}`;
                    }
                } catch  {
                // Volume deduplication is best-effort; never fail the probe over stat().
                }
            }
            return {
                ok: true,
                stats: {
                    availableBytes,
                    existingPath: current,
                    volumeKey
                }
            };
        } catch (error) {
            if (isMissingEntryError(error)) {
                const parent = parentDirectoryForPlatform(current, platform);
                if (parent !== current) {
                    current = parent;
                    continue;
                }
            }
            return {
                error,
                ok: false,
                reason: 'error'
            };
        }
    }
    return {
        ok: false,
        reason: 'error'
    };
};
const hasReclaimableWindowsVersion = async (installPath, readdirFn)=>{
    try {
        const versionsDir = `${installPath.replace(/[\\/]+$/u, '')}\\versions`;
        const entries = await readdirFn(versionsDir);
        let guidDirectories = 0;
        for (const entry of entries){
            if (GUID_DIRECTORY_PATTERN.test(entry)) {
                guidDirectories += 1;
                if (guidDirectories >= 2) {
                    return true;
                }
            }
        }
        return false;
    } catch (error) {
        // Missing versions/ directory means no previous version can be reclaimed.
        // Any other error (e.g. permission denied) conservatively avoids false positives.
        return !isMissingEntryError(error);
    }
};
const computeThresholds = (platform, targetPackageBytes, windowsReclaimable)=>{
    const packageBytes = normalizePositiveBytes(targetPackageBytes);
    const downloadBytes = packageBytes ? Math.max(MIN_DOWNLOAD_SPACE_BYTES, Math.ceil(packageBytes * 1.25) + DOWNLOAD_SAFETY_MARGIN_BYTES) : MIN_DOWNLOAD_SPACE_BYTES;
    const stagingArchiveBytes = packageBytes ? Math.max(MIN_WINDOWS_STAGING_ARCHIVE_BYTES, Math.ceil(packageBytes * 1.1) + DOWNLOAD_SAFETY_MARGIN_BYTES) : DEFAULT_WINDOWS_STAGING_ARCHIVE_BYTES;
    if (platform === 'linux') {
        const linuxInstallBytes = packageBytes ? Math.max(MIN_LINUX_INSTALL_SPACE_BYTES, Math.ceil(packageBytes * 1.25) + DOWNLOAD_SAFETY_MARGIN_BYTES) : MIN_LINUX_INSTALL_SPACE_BYTES;
        return {
            downloadBytes,
            installBytes: linuxInstallBytes,
            stagingArchiveBytes
        };
    }
    const unpackedBytes = packageBytes ? Math.max(MIN_INSTALL_SPACE_BYTES, Math.ceil(packageBytes * 2.5)) : MIN_INSTALL_SPACE_BYTES;
    return {
        downloadBytes,
        installBytes: platform === 'win32' && windowsReclaimable ? WINDOWS_RECLAIMABLE_FLOOR_BYTES : unpackedBytes,
        stagingArchiveBytes
    };
};
const evaluateDiskSpace = async (input, dependencies, startedAt)=>{
    const platform = input.platform ?? process.platform;
    const installPath = resolvePathForPlatform(input.installPath, platform);
    const cachePath = resolvePathForPlatform(input.cachePath, platform);
    if (!installPath && !cachePath) {
        return {
            durationMs: Math.max(0, dependencies.now() - startedAt),
            reason: 'no_targets',
            status: 'skipped'
        };
    }
    const windowsReclaimable = platform === 'win32' && installPath ? await hasReclaimableWindowsVersion(installPath, dependencies.readdir) : false;
    const thresholds = computeThresholds(platform, input.targetPackageBytes, windowsReclaimable);
    const installProbe = installPath ? await probeTarget(installPath, platform, dependencies.statfs, dependencies.stat) : undefined;
    const cacheProbe = cachePath ? await probeTarget(cachePath, platform, dependencies.statfs, dependencies.stat) : undefined;
    const elapsed = ()=>Math.max(0, dependencies.now() - startedAt);
    const sameVolume = installProbe?.ok === true && cacheProbe?.ok === true && Math.abs(installProbe.stats.availableBytes - cacheProbe.stats.availableBytes) <= 16 * MIB && (installProbe.stats.volumeKey !== undefined && installProbe.stats.volumeKey === cacheProbe.stats.volumeKey || installProbe.stats.existingPath === cacheProbe.stats.existingPath);
    if (sameVolume) {
        const availableBytes = Math.min(installProbe.stats.availableBytes, cacheProbe.stats.availableBytes);
        const requiredBytes = input.phase === 'download' ? thresholds.downloadBytes + (platform === 'linux' || windowsReclaimable ? 0 : thresholds.installBytes) : platform === 'win32' && windowsReclaimable ? Math.max(WINDOWS_RECLAIMABLE_FLOOR_BYTES, thresholds.stagingArchiveBytes) : thresholds.installBytes;
        if (availableBytes < requiredBytes) {
            return {
                availableBytes,
                durationMs: elapsed(),
                phase: input.phase,
                requiredBytes,
                role: 'shared',
                status: 'insufficient'
            };
        }
        return {
            durationMs: elapsed(),
            status: 'ok'
        };
    }
    let checkedCount = 0;
    let firstFailure;
    if (cacheProbe) {
        if (cacheProbe.ok) {
            checkedCount += 1;
            const cacheRequiredBytes = input.phase === 'download' ? thresholds.downloadBytes : platform === 'win32' ? thresholds.stagingArchiveBytes : 0;
            if (cacheRequiredBytes > 0 && cacheProbe.stats.availableBytes < cacheRequiredBytes) {
                return {
                    availableBytes: cacheProbe.stats.availableBytes,
                    durationMs: elapsed(),
                    phase: input.phase,
                    requiredBytes: cacheRequiredBytes,
                    role: 'cache',
                    status: 'insufficient'
                };
            }
        } else {
            firstFailure ??= cacheProbe;
        }
    }
    if (installProbe) {
        if (installProbe.ok) {
            checkedCount += 1;
            if (installProbe.stats.availableBytes < thresholds.installBytes) {
                return {
                    availableBytes: installProbe.stats.availableBytes,
                    durationMs: elapsed(),
                    phase: input.phase,
                    requiredBytes: thresholds.installBytes,
                    role: 'install',
                    status: 'insufficient'
                };
            }
        } else {
            firstFailure ??= installProbe;
        }
    }
    if (checkedCount === 0) {
        return {
            durationMs: elapsed(),
            ...firstFailure?.error === undefined ? {} : {
                error: firstFailure.error
            },
            reason: firstFailure?.reason ?? 'no_targets',
            status: 'skipped'
        };
    }
    return {
        durationMs: elapsed(),
        status: 'ok'
    };
};
/**
 * Best-effort, fail-open pre-upgrade disk space preflight.
 *
 * Never throws: any filesystem error, unsupported platform, corrupt stats, or
 * timeout resolves to `{ status: 'skipped' }` so normal updates proceed unhindered.
 */ const checkUpdateDiskSpace = async (input, dependencies = {})=>{
    const now = dependencies.now ?? Date.now;
    const startedAt = now();
    const statfsFn = 'statfs' in dependencies ? dependencies.statfs : promises_.statfs;
    if (typeof statfsFn !== 'function') {
        return {
            durationMs: Math.max(0, now() - startedAt),
            reason: 'unavailable',
            status: 'skipped'
        };
    }
    const timeoutMs = typeof input.timeoutMs === 'number' && Number.isFinite(input.timeoutMs) && input.timeoutMs > 0 ? input.timeoutMs : DEFAULT_DISK_SPACE_PREFLIGHT_TIMEOUT_MS;
    const resolvedDeps = {
        now,
        readdir: dependencies.readdir ?? promises_.readdir,
        stat: dependencies.stat ?? promises_.stat,
        statfs: statfsFn
    };
    let timer;
    const evaluation = evaluateDiskSpace(input, resolvedDeps, startedAt).catch((error)=>({
            durationMs: Math.max(0, now() - startedAt),
            error,
            reason: 'error',
            status: 'skipped'
        }));
    const timeout = new Promise((resolveTimeout)=>{
        timer = setTimeout(()=>{
            resolveTimeout({
                durationMs: Math.max(0, now() - startedAt),
                reason: 'timeout',
                status: 'skipped'
            });
        }, timeoutMs);
        if (typeof timer === 'object' && timer !== null && 'unref' in timer) {
            timer.unref();
        }
    });
    try {
        return await Promise.race([
            evaluation,
            timeout
        ]);
    } catch (error) {
        return {
            durationMs: Math.max(0, now() - startedAt),
            error,
            reason: 'error',
            status: 'skipped'
        };
    } finally{
        if (timer !== undefined) {
            clearTimeout(timer);
        }
    }
};

// EXTERNAL MODULE: ../../node_modules/.pnpm/electron-updater@6.8.9_patc_bb700579e28e7ac6a3cd4a643b858758/node_modules/electron-updater/out/main.js
var main = __wp_4580;
;

export { ERR_UPDATER_DISK_SPACE_INSUFFICIENT, DEFAULT_DISK_SPACE_PREFLIGHT_TIMEOUT_MS, MIB, MAX_ANCESTOR_HOPS, MIN_DOWNLOAD_SPACE_BYTES, MIN_INSTALL_SPACE_BYTES, MIN_LINUX_INSTALL_SPACE_BYTES, DOWNLOAD_SAFETY_MARGIN_BYTES, MIN_WINDOWS_STAGING_ARCHIVE_BYTES, DEFAULT_WINDOWS_STAGING_ARCHIVE_BYTES, WINDOWS_RECLAIMABLE_FLOOR_BYTES, GUID_DIRECTORY_PATTERN, disk_space_preflight_errorCode, normalizePositiveBytes, windowsDriveKey, isMissingEntryError, resolvePathForPlatform, parentDirectoryForPlatform, resolveDefaultCacheDirectory, formatDiskSpaceErrorMessage, createDiskSpacePreflightError, probeTarget, hasReclaimableWindowsVersion, computeThresholds, evaluateDiskSpace, checkUpdateDiskSpace, main };
