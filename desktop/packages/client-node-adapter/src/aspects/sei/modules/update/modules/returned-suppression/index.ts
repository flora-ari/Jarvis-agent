import * as external_node_path_ from 'node:path';
import * as external_node_fs_namespaceObject from 'node:fs';
import * as external_node_crypto_ from 'node:crypto';





const MAX_BYTES = 16384;
const MAX_ENTRIES = 32;
const SAFE_VERSION = /^[0-9][0-9A-Za-z.+-]{0,79}$/u;
const NUMERIC_BUILD = /^\d{1,20}$/u;
const isValidVersionInfo = (value)=>{
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const candidate = value;
    return typeof candidate['version'] === 'string' && SAFE_VERSION.test(candidate['version']) && typeof candidate['build'] === 'string' && SAFE_VERSION.test(candidate['build']);
};
const sameVersion = (a, b)=>a.version === b.version && a.build === b.build;
const isHigherOrEqualBuild = (current, target)=>{
    if (sameVersion(current, target)) {
        return true;
    }
    if (NUMERIC_BUILD.test(current.build) && NUMERIC_BUILD.test(target.build)) {
        return BigInt(current.build) >= BigInt(target.build);
    }
    return false;
};
const isValidEntry = (value)=>{
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const entry = value;
    const source = {
        version: entry['sourceVersion'],
        build: entry['sourceBuild']
    };
    const target = {
        version: entry['targetVersion'],
        build: entry['targetBuild']
    };
    return isValidVersionInfo(source) && isValidVersionInfo(target) && !sameVersion(source, target) && typeof entry['observedAt'] === 'number' && Number.isSafeInteger(entry['observedAt']) && entry['observedAt'] > 0;
};
/**
 * Permanently suppresses proactive update prompts for target versions that
 * returned to the unchanged source version after an update restart.
 *
 * - No TTL / expiration: persists permanently across restarts until a newer
 *   version is published or installed.
 * - Does not block explicit manual "Check for Updates" actions.
 */ class ReturnedUpdateSuppressionStore {
    constructor(filePath){
        this.filePath = filePath;
        this.entries = [];
        this.loaded = false;
    }
    suppress(source, target, observedAt = Date.now()) {
        if (!isValidVersionInfo(source) || !isValidVersionInfo(target) || sameVersion(source, target)) {
            return false;
        }
        const existing = this.load();
        const nextEntry = {
            sourceVersion: source.version,
            sourceBuild: source.build,
            targetVersion: target.version,
            targetBuild: target.build,
            observedAt: Number.isSafeInteger(observedAt) && observedAt > 0 ? observedAt : Date.now()
        };
        const filtered = existing.filter((entry)=>!(entry.targetVersion === target.version && entry.targetBuild === target.build));
        filtered.push(nextEntry);
        if (filtered.length > MAX_ENTRIES) {
            filtered.splice(0, filtered.length - MAX_ENTRIES);
        }
        this.entries = filtered;
        this.loaded = true;
        this.persist(filtered);
        return true;
    }
    isSuppressed(target) {
        if (!target || !isValidVersionInfo(target)) {
            return false;
        }
        return this.load().some((entry)=>entry.targetVersion === target.version && entry.targetBuild === target.build);
    }
    hasSuppressionForSource(current) {
        if (!current || !isValidVersionInfo(current)) {
            return false;
        }
        return this.load().some((entry)=>entry.sourceVersion === current.version && entry.sourceBuild === current.build);
    }
    pruneUpgraded(current) {
        if (!current || !isValidVersionInfo(current)) {
            return;
        }
        const existing = this.load();
        if (existing.length === 0) {
            return;
        }
        const retained = existing.filter((entry)=>{
            const stillOnSource = entry.sourceVersion === current.version && entry.sourceBuild === current.build;
            if (stillOnSource) {
                return true;
            }
            return !isHigherOrEqualBuild(current, {
                version: entry.targetVersion,
                build: entry.targetBuild
            });
        });
        if (retained.length !== existing.length) {
            this.entries = retained;
            this.persist(retained);
        }
    }
    list() {
        return [
            ...this.load()
        ];
    }
    load() {
        if (this.loaded) {
            return this.entries;
        }
        this.loaded = true;
        this.entries = this.readFromDisk();
        return this.entries;
    }
    readFromDisk() {
        try {
            if (!(0,external_node_path_.isAbsolute)(this.filePath)) {
                return [];
            }
            const stat = (0,external_node_fs_namespaceObject.lstatSync)(this.filePath);
            if (!stat.isFile() || stat.isSymbolicLink() || stat.size <= 0 || stat.size > MAX_BYTES) {
                return [];
            }
            const fd = (0,external_node_fs_namespaceObject.openSync)(this.filePath, 'r');
            let raw;
            try {
                const fdStat = (0,external_node_fs_namespaceObject.fstatSync)(fd);
                if (!fdStat.isFile() || fdStat.size <= 0 || fdStat.size > MAX_BYTES) {
                    return [];
                }
                const buffer = Buffer.alloc(fdStat.size);
                const bytesRead = (0,external_node_fs_namespaceObject.readSync)(fd, buffer, 0, buffer.length, 0);
                if (bytesRead !== buffer.length) {
                    return [];
                }
                raw = buffer.toString('utf8');
            } finally{
                (0,external_node_fs_namespaceObject.closeSync)(fd);
            }
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed['schema'] !== 1 || !Array.isArray(parsed['entries'])) {
                return [];
            }
            const valid = parsed.entries.filter(isValidEntry);
            return valid.slice(-MAX_ENTRIES);
        } catch  {
            return [];
        }
    }
    persist(entries) {
        if (!(0,external_node_path_.isAbsolute)(this.filePath)) {
            return;
        }
        const directory = (0,external_node_path_.dirname)(this.filePath);
        const temporary = (0,external_node_path_.join)(directory, `.${(0,external_node_crypto_.randomUUID)()}.tmp`);
        try {
            (0,external_node_fs_namespaceObject.mkdirSync)(directory, {
                recursive: true,
                mode: 448
            });
            const payload = {
                schema: 1,
                entries
            };
            const fd = (0,external_node_fs_namespaceObject.openSync)(temporary, 'wx', 384);
            try {
                (0,external_node_fs_namespaceObject.writeFileSync)(fd, JSON.stringify(payload));
                (0,external_node_fs_namespaceObject.fsyncSync)(fd);
            } finally{
                (0,external_node_fs_namespaceObject.closeSync)(fd);
            }
            (0,external_node_fs_namespaceObject.renameSync)(temporary, this.filePath);
        } catch  {
        // Keep the in-memory suppression active even if the profile is temporarily unwritable.
        } finally{
            try {
                (0,external_node_fs_namespaceObject.rmSync)(temporary, {
                    force: true
                });
            } catch  {
            // Best-effort temp cleanup.
            }
        }
    }
}

;

export { MAX_BYTES, MAX_ENTRIES, SAFE_VERSION, NUMERIC_BUILD, isValidVersionInfo, sameVersion, isHigherOrEqualBuild, isValidEntry, ReturnedUpdateSuppressionStore };
