import { isCacheId } from './utils';
import { promises_ } from '../../aspects/sei/modules/preferences/modules/runtime/index';
import { parseCacheEntry } from './utils';
import { freshCacheEntry } from './utils';
import { cacheHash } from './utils';
import { validFileSize } from './utils';
import { decodeCacheChunk } from './utils';
import { MAX_CACHE_BYTES } from './consts';
import { DISK_RESERVE_BYTES } from './consts';
import { MAX_MEMORY_CACHE_BYTES } from './consts';
import { PreferencesShellService } from '../../aspects/sei/modules/preferences/index';
import { SerialTask } from '../../base/serial-task/index';
import * as external_node_path_ from 'node:path';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class FileCacheStore {
    get directory() {
        // Keep the existing disk namespace so a module rename retains cached files.
        return (0,external_node_path_.join)((0,external_node_path_.dirname)(this.preferences.settingsPath), 'file-preview-cache');
    }
    path(id, extension) {
        if (!isCacheId(id)) {
            throw new Error('Invalid cache identifier');
        }
        return (0,external_node_path_.join)(this.directory, `${id}.${extension}`);
    }
    async initialize() {
        await this.tasks.run(async ()=>await this.load());
    }
    async load() {
        if (this.initialized) {
            return;
        }
        await (0,promises_.mkdir)(this.directory, {
            recursive: true,
            mode: 448
        });
        this.entries.clear();
        this.keyIndex.clear();
        this.touched.clear();
        this.clearMemory();
        const names = await (0,promises_.readdir)(this.directory);
        for (const name of names){
            if (!name.endsWith('.json') || !isCacheId(name.slice(0, -5))) {
                continue;
            }
            try {
                const metadata = await (0,promises_.lstat)((0,external_node_path_.join)(this.directory, name));
                if (!metadata.isFile() || metadata.size > 4096) {
                    continue;
                }
                const entry = parseCacheEntry(JSON.parse(await (0,promises_.readFile)((0,external_node_path_.join)(this.directory, name), 'utf8')));
                if (!entry || `${entry.id}.json` !== name || !freshCacheEntry(entry, Date.now())) {
                    continue;
                }
                const body = await (0,promises_.lstat)(this.path(entry.id, 'body'));
                if (body.isFile() && body.size === entry.byteLength) {
                    this.entries.set(entry.id, entry);
                    const indexKey = this.indexKey(entry.namespace, entry.keyHash);
                    const previous = this.entries.get(this.keyIndex.get(indexKey) ?? '');
                    // Recover the newest complete replacement if a process stopped before retiring its predecessor.
                    if (!previous || previous.storedAt <= entry.storedAt) {
                        this.keyIndex.set(indexKey, entry.id);
                    }
                }
            } catch  {
            // Broken metadata/body pairs are discarded below, never returned as complete files.
            }
        }
        for (const name of names){
            const id = name.replace(/\.(?:json\.tmp|json|body|tmp)$/, '');
            if (isCacheId(id) && !this.entries.has(id)) {
                await (0,promises_.rm)((0,external_node_path_.join)(this.directory, name), {
                    force: true
                });
            }
        }
        this.initialized = true;
        await this.evict(0);
        this.lastMaintenanceAt = Date.now();
    }
    async find(namespace, key) {
        return await this.tasks.run(async ()=>{
            await this.load();
            await this.maintain();
            const keyHash = cacheHash(key);
            const entry = this.entries.get(this.keyIndex.get(this.indexKey(namespace, keyHash)) ?? '');
            if (!entry) {
                return undefined;
            }
            // Expiry is checked on every hit, even between maintenance runs.
            if (!freshCacheEntry(entry, Date.now())) {
                await this.removeEntry(entry);
                return undefined;
            }
            entry.lastAccessAt = Date.now();
            this.touched.add(entry.id);
            return entry;
        });
    }
    async read(namespace, id, offset) {
        return await this.tasks.run(async ()=>{
            await this.load();
            const entry = this.entries.get(id);
            if (!entry || entry.namespace !== namespace || !freshCacheEntry(entry, Date.now()) || !Number.isSafeInteger(offset) || offset < 0 || offset >= entry.byteLength) {
                return null;
            }
            let bytes = this.memory.get(id);
            if (bytes) {
                // Keep only complete bounded files and move this entry to the end of the memory LRU.
                this.memory.delete(id);
                this.memory.set(id, bytes);
            } else {
                const metadata = await (0,promises_.lstat)(this.path(id, 'body'));
                if (!metadata.isFile() || metadata.size !== entry.byteLength) {
                    await this.removeEntry(entry);
                    return null;
                }
                const handle = await (0,promises_.open)(this.path(id, 'body'), 'r');
                try {
                    bytes = Buffer.alloc(entry.byteLength);
                    let position = 0;
                    while(position < bytes.length){
                        const { bytesRead } = await handle.read(bytes, position, bytes.length - position, position);
                        if (bytesRead === 0) {
                            return null;
                        }
                        position += bytesRead;
                    }
                    this.remember(id, bytes);
                } finally{
                    await handle.close();
                }
            }
            return bytes.subarray(offset, Math.min(offset + (/* inlined export .CHUNK_BYTES */262144), bytes.length)).toString('base64');
        });
    }
    async begin(scopeId, namespace, key, byteLength) {
        return await this.tasks.run(async ()=>{
            await this.load();
            await this.maintain();
            if (!validFileSize(byteLength) || this.pending.size >= (/* inlined export .MAX_PENDING_WRITES */8) || !await this.hasSpace(byteLength)) {
                return null;
            }
            await this.evict(byteLength);
            const id = (0,external_node_crypto_.randomUUID)();
            await (0,promises_.writeFile)(this.path(id, 'tmp'), Buffer.alloc(0), {
                mode: 384,
                flag: 'wx'
            });
            this.pending.set(id, {
                id,
                scopeId,
                namespace,
                keyHash: cacheHash(key),
                byteLength,
                cancelled: false,
                offset: 0,
                updatedAt: Date.now()
            });
            return id;
        });
    }
    writeScope(id) {
        const pending = this.pending.get(id);
        if (!pending || pending.cancelled) {
            return undefined;
        }
        return pending.scopeId;
    }
    async write(id, offset, dataBase64) {
        return await this.tasks.run(async ()=>{
            const pending = this.pending.get(id);
            const bytes = decodeCacheChunk(dataBase64);
            if (!pending || pending.cancelled || Date.now() - pending.updatedAt >= (/* inlined export .WRITE_IDLE_MS */300000) || !bytes || pending.offset !== offset || offset + bytes.length > pending.byteLength || !await this.hasSpace(bytes.length)) {
                await this.abortInternal(id);
                return false;
            }
            await (0,promises_.writeFile)(this.path(id, 'tmp'), bytes, {
                flag: 'a',
                mode: 384
            });
            pending.offset += bytes.length;
            pending.updatedAt = Date.now();
            return true;
        });
    }
    async commit(id) {
        return await this.tasks.run(async ()=>{
            const pending = this.pending.get(id);
            if (!pending || pending.cancelled || pending.offset !== pending.byteLength || Date.now() - pending.updatedAt >= (/* inlined export .WRITE_IDLE_MS */300000) || !await this.hasSpace(0)) {
                await this.abortInternal(id);
                return false;
            }
            const bytes = await (0,promises_.lstat)(this.path(id, 'tmp'));
            if (!bytes.isFile() || bytes.size !== pending.byteLength) {
                await this.abortInternal(id);
                return false;
            }
            const now = Date.now();
            const entry = {
                id,
                namespace: pending.namespace,
                keyHash: pending.keyHash,
                byteLength: pending.byteLength,
                storedAt: now,
                lastAccessAt: now
            };
            await (0,promises_.rename)(this.path(id, 'tmp'), this.path(id, 'body'));
            await this.saveMetadata(entry);
            this.entries.set(id, entry);
            this.keyIndex.set(this.indexKey(entry.namespace, entry.keyHash), entry.id);
            this.pending.delete(id);
            for (const previous of this.entries.values()){
                if (previous.id !== entry.id && previous.namespace === entry.namespace && previous.keyHash === entry.keyHash) {
                    await this.removeEntry(previous);
                }
            }
            return true;
        });
    }
    async abort(id) {
        await this.tasks.run(async ()=>await this.abortInternal(id));
    }
    async abortInternal(id) {
        const pending = this.pending.get(id);
        if (!pending) {
            return;
        }
        pending.cancelled = true;
        pending.updatedAt = 0;
        await (0,promises_.rm)(this.path(id, 'tmp'), {
            force: true
        });
        if (!this.entries.has(id)) {
            await (0,promises_.rm)(this.path(id, 'body'), {
                force: true
            });
            await (0,promises_.rm)(this.path(id, 'json'), {
                force: true
            });
        }
        this.pending.delete(id);
    }
    async sweep() {
        await this.tasks.run(async ()=>{
            await this.load();
            await this.sweepInternal();
        });
    }
    async sweepInternal() {
        const now = Date.now();
        for (const pending of this.pending.values()){
            if (now - pending.updatedAt >= (/* inlined export .WRITE_IDLE_MS */300000)) {
                await this.abortInternal(pending.id);
            }
        }
        for (const entry of this.entries.values()){
            if (!freshCacheEntry(entry, now)) {
                await this.removeEntry(entry);
            }
        }
        await this.evict(0);
        await this.flushTouched();
        this.lastMaintenanceAt = now;
    }
    async maintain() {
        const now = Date.now();
        if (now < this.lastMaintenanceAt || now - this.lastMaintenanceAt >= (/* inlined export .CACHE_ACCESS_MAINTENANCE_INTERVAL_MS */60000)) {
            await this.sweepInternal();
        }
    }
    async evict(additionalBytes) {
        let total = [
            ...this.entries.values()
        ].reduce((sum, entry)=>sum + entry.byteLength, 0) + [
            ...this.pending.values()
        ].reduce((sum, pending)=>sum + pending.byteLength, 0) + additionalBytes;
        if (total <= MAX_CACHE_BYTES) {
            return;
        }
        for (const entry of [
            ...this.entries.values()
        ].sort((a, b)=>a.lastAccessAt - b.lastAccessAt)){
            if (total <= MAX_CACHE_BYTES) {
                break;
            }
            await this.removeEntry(entry);
            total -= entry.byteLength;
        }
    }
    async hasSpace(bytes) {
        const space = await (0,promises_.statfs)(this.directory, {
            bigint: true
        });
        return space.bavail * space.bsize >= BigInt(DISK_RESERVE_BYTES + bytes);
    }
    async saveMetadata(entry) {
        const temporary = (0,external_node_path_.join)(this.directory, `${entry.id}.json.tmp`);
        try {
            await (0,promises_.writeFile)(temporary, JSON.stringify(entry), {
                mode: 384
            });
            await (0,promises_.rename)(temporary, this.path(entry.id, 'json'));
        } finally{
            await (0,promises_.rm)(temporary, {
                force: true
            });
        }
    }
    async removeEntry(entry) {
        this.forget(entry.id);
        this.touched.delete(entry.id);
        await (0,promises_.rm)(this.path(entry.id, 'json'), {
            force: true
        });
        await (0,promises_.rm)(this.path(entry.id, 'body'), {
            force: true
        });
        this.entries.delete(entry.id);
        const key = this.indexKey(entry.namespace, entry.keyHash);
        if (this.keyIndex.get(key) === entry.id) {
            this.keyIndex.delete(key);
        }
    }
    indexKey(namespace, keyHash) {
        return `${namespace}:${keyHash}`;
    }
    remember(id, bytes) {
        this.forget(id);
        this.memory.set(id, bytes);
        this.memoryBytes += bytes.length;
        while(this.memoryBytes > MAX_MEMORY_CACHE_BYTES || this.memory.size > (/* inlined export .MAX_MEMORY_CACHE_ENTRIES */32)){
            const oldest = this.memory.keys().next().value;
            if (!oldest) {
                break;
            }
            this.forget(oldest);
        }
    }
    forget(id) {
        const bytes = this.memory.get(id);
        if (bytes) {
            this.memoryBytes -= bytes.length;
            this.memory.delete(id);
        }
    }
    clearMemory() {
        this.memory.clear();
        this.memoryBytes = 0;
    }
    async flushTouched() {
        for (const id of this.touched){
            const entry = this.entries.get(id);
            if (!entry) {
                this.touched.delete(id);
                continue;
            }
            try {
                await this.saveMetadata(entry);
                this.touched.delete(id);
            } catch  {
            // A failed LRU checkpoint must not turn valid cached bytes into a download miss.
            }
        }
    }
    async flushAccesses() {
        await this.tasks.run(async ()=>await this.flushTouched());
    }
    async clear() {
        await this.tasks.run(async ()=>{
            this.pending.clear();
            this.entries.clear();
            this.keyIndex.clear();
            this.touched.clear();
            this.clearMemory();
            this.lastMaintenanceAt = 0;
            this.initialized = false;
            await (0,promises_.rm)(this.directory, {
                recursive: true,
                force: true
            });
        });
    }
    async invalidate(id) {
        await this.tasks.run(async ()=>{
            await this.abortInternal(id);
            const entry = this.entries.get(id);
            if (entry) {
                await this.removeEntry(entry);
            }
        });
    }
    async discardPending() {
        await this.tasks.run(async ()=>{
            for (const id of this.pending.keys()){
                await this.abortInternal(id);
            }
        });
    }
    constructor(){
        this.initialized = false;
        this.lastMaintenanceAt = 0;
        this.entries = new Map();
        this.keyIndex = new Map();
        this.touched = new Set();
        this.pending = new Map();
        this.memory = new Map();
        this.memoryBytes = 0;
    }
}
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], FileCacheStore.prototype, "preferences", void 0);
__decorate([
    inject(SerialTask),
    __metadata("design:type", typeof SerialTask === "undefined" ? Object : SerialTask)
], FileCacheStore.prototype, "tasks", void 0);
FileCacheStore = __decorate([
    injectable()
], FileCacheStore);

;

export { FileCacheStore };
