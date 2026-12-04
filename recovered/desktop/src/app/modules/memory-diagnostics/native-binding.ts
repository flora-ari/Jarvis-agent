import { isMemoryBytes } from '../../../modules/memory-diagnostics/protocol';
import { readLinuxProcessMemory } from './linux-proc';
import { readLinuxProcessFootprint } from './linux-proc';
import { DesktopAssets } from '../assets/index';
import { DesktopConfiguration } from '../configuration/index';
import * as external_node_path_ from 'node:path';
import * as external_node_module_namespaceObject from 'node:module';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











const resolveWindowsNativeMemoryAddonPath = (appPath, resourcesPath, isPackaged)=>{
    const architecture = process.arch;
    if (architecture !== 'x64' && architecture !== 'arm64') {
        return undefined;
    }
    if (isPackaged) {
        return (0,external_node_path_.join)(resourcesPath, 'tools', 'windows', 'today-windows-foreground.node');
    }
    return (0,external_node_path_.join)(appPath, 'dist', 'native', 'windows-foreground', `win-${architecture}`, 'today-windows-foreground.node');
};
class DesktopNativeMemoryReader {
    readNativeHostMemory(pid) {
        if (!Number.isSafeInteger(pid) || pid <= 0) {
            return {
                available: false
            };
        }
        this.ensureLoaded();
        const platform = this.configuration.platform;
        if (platform === 'darwin' && this.macReader) {
            try {
                const footprint = this.macReader(pid);
                if (!footprint || !isMemoryBytes(footprint.physFootprintBytes)) {
                    return {
                        available: true,
                        observation: {
                            pid,
                            role: 'native_host',
                            source: 'native_process',
                            sampledAt: Date.now(),
                            status: 'unavailable'
                        }
                    };
                }
                const metrics = {
                    physFootprintBytes: footprint.physFootprintBytes,
                    ...isMemoryBytes(footprint.residentBytes) ? {
                        rssBytes: footprint.residentBytes
                    } : {}
                };
                return {
                    available: true,
                    observation: {
                        pid,
                        role: 'native_host',
                        source: 'native_process',
                        sampledAt: Date.now(),
                        status: 'ok',
                        metrics,
                        ...isMemoryBytes(footprint.creationTime) ? {
                            creationTime: footprint.creationTime
                        } : {}
                    }
                };
            } catch  {
                return {
                    available: true,
                    observation: {
                        pid,
                        role: 'native_host',
                        source: 'native_process',
                        sampledAt: Date.now(),
                        status: 'unavailable'
                    }
                };
            }
        }
        if (platform === 'win32' && this.winReader) {
            try {
                const memory = this.winReader(pid);
                if (!memory || !isMemoryBytes(memory.workingSetBytes) || !isMemoryBytes(memory.privateBytes)) {
                    return {
                        available: true,
                        observation: {
                            pid,
                            role: 'native_host',
                            source: 'native_process',
                            sampledAt: Date.now(),
                            status: 'unavailable'
                        }
                    };
                }
                return {
                    available: true,
                    observation: {
                        pid,
                        role: 'native_host',
                        source: 'native_process',
                        sampledAt: Date.now(),
                        status: 'ok',
                        metrics: {
                            workingSetBytes: memory.workingSetBytes,
                            privateBytes: memory.privateBytes
                        },
                        ...isMemoryBytes(memory.creationTime) ? {
                            creationTime: memory.creationTime
                        } : {}
                    }
                };
            } catch  {
                return {
                    available: true,
                    observation: {
                        pid,
                        role: 'native_host',
                        source: 'native_process',
                        sampledAt: Date.now(),
                        status: 'unavailable'
                    }
                };
            }
        }
        if (platform === 'linux') {
            const sample = readLinuxProcessMemory(pid);
            if (!sample || sample.creationTime === undefined) {
                return {
                    available: false
                };
            }
            return {
                available: true,
                observation: {
                    pid,
                    role: 'native_host',
                    source: 'native_process',
                    sampledAt: Date.now(),
                    status: 'ok',
                    metrics: {
                        privateBytes: sample.privateBytes,
                        ...sample.rssBytes === undefined ? {} : {
                            rssBytes: sample.rssBytes
                        }
                    },
                    creationTime: sample.creationTime
                }
            };
        }
        return {
            available: false
        };
    }
    readProcessFootprints(pids) {
        this.ensureLoaded();
        const platform = this.configuration.platform;
        if (platform === 'linux') {
            const footprints = {};
            for (const pid of pids){
                if (!Number.isSafeInteger(pid) || pid <= 0 || pid in footprints) {
                    continue;
                }
                const footprint = readLinuxProcessFootprint(pid);
                if (!footprint) {
                    continue;
                }
                footprints[pid] = footprint;
            }
            return footprints;
        }
        if (platform !== 'darwin' || !this.macReader) {
            return {};
        }
        const footprints = {};
        for (const pid of pids){
            if (!Number.isSafeInteger(pid) || pid <= 0 || pid in footprints) {
                continue;
            }
            try {
                const footprint = this.macReader(pid);
                if (!footprint || !isMemoryBytes(footprint.physFootprintBytes)) {
                    continue;
                }
                footprints[pid] = {
                    physFootprintBytes: footprint.physFootprintBytes,
                    ...isMemoryBytes(footprint.residentBytes) ? {
                        rssBytes: footprint.residentBytes
                    } : {}
                };
            } catch  {
            // An exited or unreadable PID is skipped without blocking remaining processes.
            }
        }
        return footprints;
    }
    ensureLoaded() {
        if (this.resolved) {
            return;
        }
        this.resolved = true;
        const platform = this.configuration.platform;
        try {
            if (platform === 'darwin') {
                const path = this.assets.windowChromePath;
                const requireBinding = (0,external_node_module_namespaceObject.createRequire)(path);
                const binding = requireBinding(path);
                if (typeof binding?.readProcessFootprint === 'function') {
                    this.macReader = binding.readProcessFootprint.bind(binding);
                }
                return;
            }
            if (platform === 'win32') {
                const { application, resourcesPath } = this.configuration;
                const path = resolveWindowsNativeMemoryAddonPath(application.getAppPath(), resourcesPath, application.isPackaged);
                if (!path) {
                    return;
                }
                const requireBinding = (0,external_node_module_namespaceObject.createRequire)(path);
                const binding = requireBinding(path);
                if (typeof binding?.readProcessMemory === 'function') {
                    this.winReader = binding.readProcessMemory.bind(binding);
                }
            }
        } catch  {
        // Missing local native addon falls back cleanly to subprocess sampling.
        }
    }
    constructor(){
        this.resolved = false;
    }
}
__decorate([
    inject(DesktopAssets),
    __metadata("design:type", typeof DesktopAssets === "undefined" ? Object : DesktopAssets)
], DesktopNativeMemoryReader.prototype, "assets", void 0);
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopNativeMemoryReader.prototype, "configuration", void 0);
DesktopNativeMemoryReader = __decorate([
    injectable()
], DesktopNativeMemoryReader);

;

export { resolveWindowsNativeMemoryAddonPath, DesktopNativeMemoryReader };
