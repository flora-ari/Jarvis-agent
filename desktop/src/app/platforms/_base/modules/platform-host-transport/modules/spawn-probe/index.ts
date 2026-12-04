import { getPlatformHostErrorCode } from '../diagnostics/utils';
import { getSpawnBinaryRole } from './utils';
import { promises_ } from '../../../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { utils_sameFile } from './utils';
import { PLATFORM_HOST_SPAWN_PROBE_MAX_HASH_BYTES } from './consts';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate } from 'tslib';
import { injectable } from 'inversify';









class PlatformHostSpawnProbe {
    start(binaryPath, error, logPrefix) {
        if (this.completion || logPrefix !== 'windows-platform-host' || getPlatformHostErrorCode(error) !== 'EPERM') {
            return;
        }
        this.snapshot = {
            nativeHostSpawnProbeState: 'pending',
            nativeHostSpawnProbeBinaryRole: getSpawnBinaryRole(binaryPath)
        };
        this.accepting = true;
        this.controller = new AbortController();
        this.completion = new Promise((resolve)=>{
            this.resolveCompletion = resolve;
        });
        this.timer = setTimeout(()=>{
            this.snapshot = {
                ...this.snapshot,
                nativeHostSpawnProbeState: 'timed_out'
            };
            this.accepting = false;
            this.controller?.abort();
            this.finish();
        }, (/* inlined export .PLATFORM_HOST_SPAWN_PROBE_BUDGET_MS */250));
        this.timer.unref();
        this.collect(binaryPath, this.controller.signal);
    }
    getSnapshot() {
        return {
            ...this.snapshot
        };
    }
    async wait() {
        await this.completion;
    }
    finish() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = undefined;
        }
        this.resolveCompletion?.();
        this.resolveCompletion = undefined;
    }
    record(diagnostic) {
        if (this.accepting) {
            this.snapshot = {
                ...this.snapshot,
                ...diagnostic
            };
        }
    }
    async collect(binaryPath, signal) {
        try {
            const stat = await (0,promises_.lstat)(binaryPath);
            if (signal.aborted) {
                return;
            }
            if (!stat.isFile()) {
                this.record({
                    nativeHostSpawnProbeFileState: stat.isSymbolicLink() ? 'symlink' : stat.isDirectory() ? 'directory' : 'other'
                });
                return;
            }
            this.record({
                nativeHostSpawnProbeFileState: 'regular',
                nativeHostSpawnProbeBytes: stat.size
            });
            // The ADS is read only for the configured Windows Host, never arbitrary files or directories.
            try {
                const zoneFile = await (0,promises_.open)(`${binaryPath}:Zone.Identifier`, 'r');
                try {
                    const zone = Buffer.alloc(4097);
                    const { bytesRead } = await zoneFile.read(zone, 0, zone.length, 0);
                    this.record({
                        nativeHostSpawnProbeZoneState: 'present'
                    });
                    if (bytesRead <= 4096) {
                        const match = /^ZoneId=([0-4])\r?$/mu.exec(zone.subarray(0, bytesRead).toString('utf8'));
                        if (match) {
                            this.record({
                                nativeHostSpawnProbeZoneId: Number(match[1])
                            });
                        }
                    }
                } finally{
                    await zoneFile.close();
                }
            } catch (error) {
                this.record({
                    nativeHostSpawnProbeZoneState: getPlatformHostErrorCode(error) === 'ENOENT' ? 'absent' : 'unavailable'
                });
            }
            if (signal.aborted) {
                return;
            }
            const file = await (0,promises_.open)(binaryPath, 'r');
            try {
                if (!utils_sameFile(stat, await file.stat())) {
                    this.record({
                        nativeHostSpawnProbeHashState: 'changed'
                    });
                    return;
                }
                const header = Buffer.alloc(4096);
                const { bytesRead } = await file.read(header, 0, header.byteLength, 0);
                this.record({
                    nativeHostSpawnProbeReadable: true
                });
                if (bytesRead >= 64 && header[0] === 0x4d && header[1] === 0x5a) {
                    const peOffset = header.readUInt32LE(0x3c);
                    if (peOffset <= bytesRead - 24 && header.readUInt32LE(peOffset) === 0x00004550) {
                        const machine = header.readUInt16LE(peOffset + 4);
                        const architecture = machine === 0x8664 ? 'x64' : machine === 0xaa64 ? 'arm64' : 'other';
                        this.record({
                            nativeHostSpawnProbeBinaryFormat: 'pe',
                            nativeHostSpawnProbeArchitecture: architecture
                        });
                        const optional = peOffset + 24;
                        const magic = optional + 2 <= bytesRead ? header.readUInt16LE(optional) : undefined;
                        const directory = optional + (magic === 0x20b ? 112 : magic === 0x10b ? 96 : 4096);
                        if (directory + 40 <= bytesRead) {
                            this.record({
                                nativeHostSpawnProbeCertificateTablePresent: header.readUInt32LE(directory + 32) !== 0 && header.readUInt32LE(directory + 36) !== 0
                            });
                        }
                    } else {
                        this.record({
                            nativeHostSpawnProbeBinaryFormat: 'unverified'
                        });
                    }
                } else {
                    this.record({
                        nativeHostSpawnProbeBinaryFormat: 'not_pe'
                    });
                }
                if (signal.aborted) {
                    return;
                }
                if (stat.size > PLATFORM_HOST_SPAWN_PROBE_MAX_HASH_BYTES) {
                    this.record({
                        nativeHostSpawnProbeHashState: 'oversize'
                    });
                    return;
                }
                const hash = (0,external_node_crypto_.createHash)('sha256');
                const chunk = Buffer.alloc(64 * 1024);
                let position = 0;
                while(position < stat.size){
                    if (signal.aborted) {
                        return;
                    }
                    const result = await file.read(chunk, 0, Math.min(chunk.length, stat.size - position), position);
                    if (result.bytesRead === 0) {
                        this.record({
                            nativeHostSpawnProbeHashState: 'changed'
                        });
                        return;
                    }
                    hash.update(chunk.subarray(0, result.bytesRead));
                    position += result.bytesRead;
                }
                const final = await file.stat();
                const finalPath = await (0,promises_.lstat)(binaryPath);
                if (!utils_sameFile(stat, final) || !finalPath.isFile() || !utils_sameFile(stat, finalPath)) {
                    this.record({
                        nativeHostSpawnProbeHashState: 'changed'
                    });
                    return;
                }
                this.record({
                    nativeHostSpawnProbeHashState: 'completed',
                    nativeHostSpawnProbeSha256: hash.digest('hex')
                });
            } finally{
                await file.close();
            }
        } catch (error) {
            this.record({
                ...this.snapshot.nativeHostSpawnProbeFileState === undefined ? {
                    nativeHostSpawnProbeFileState: getPlatformHostErrorCode(error) === 'ENOENT' ? 'missing' : 'unavailable'
                } : {
                    nativeHostSpawnProbeReadable: false
                },
                nativeHostSpawnProbeErrorCode: getPlatformHostErrorCode(error)
            });
        } finally{
            if (this.accepting) {
                this.record({
                    nativeHostSpawnProbeState: 'completed'
                });
                this.accepting = false;
            }
            this.finish();
        }
    }
    constructor(){
        this.snapshot = {};
        this.accepting = false;
    }
}
PlatformHostSpawnProbe = __decorate([
    injectable()
], PlatformHostSpawnProbe);

;

export { PlatformHostSpawnProbe };
