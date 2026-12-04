import { CACHE_CLEANUP_INTERVAL_MS } from './consts';
import { validCacheKey } from './utils';
import { cacheHash } from './utils';
import { AccountShellService } from '../../aspects/sei/modules/account/index';
import { AccountSessionBarrier } from '../../aspects/sei/modules/account-session-barrier/index';
import { PreferencesShellService } from '../../aspects/sei/modules/preferences/index';
import { FileCacheStore } from './index';
import * as external_node_crypto_ from 'node:crypto';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';












class FileCacheService {
    async initialize() {
        if (this.timer || this.disposed) {
            return;
        }
        await this.quiet(undefined, async ()=>{
            this.watchTrafficLane();
            await this.store.initialize();
        });
        this.timer = setInterval(()=>{
            this.quiet(undefined, async ()=>await this.store.sweep());
        }, CACHE_CLEANUP_INTERVAL_MS);
        this.timer.unref();
    }
    async open(params) {
        return await this.quiet(null, async ()=>{
            if (!validCacheKey(params.key)) {
                return null;
            }
            const scope = this.currentScope();
            if (!scope) {
                return null;
            }
            const entry = await this.store.find(scope.namespace, params.key);
            if (!this.owns(scope.id)) {
                return null;
            }
            return {
                scopeId: scope.id,
                entry: entry ? {
                    entryId: entry.id,
                    byteLength: entry.byteLength
                } : null
            };
        });
    }
    async read(params) {
        return await this.quiet(null, async ()=>{
            const scope = this.currentScope();
            if (!scope || scope.id !== params.scopeId) {
                return null;
            }
            const bytes = await this.store.read(scope.namespace, params.entryId, params.offset);
            if (!this.owns(scope.id)) {
                return null;
            }
            return bytes;
        });
    }
    async beginWrite(params) {
        return await this.quiet(null, async ()=>{
            const scope = this.currentScope();
            if (!scope || scope.id !== params.scopeId || !validCacheKey(params.key)) {
                return null;
            }
            const id = await this.store.begin(scope.id, scope.namespace, params.key, params.byteLength);
            if (!this.owns(scope.id)) {
                if (id) {
                    await this.store.abort(id);
                }
                return null;
            }
            return id;
        });
    }
    async writeChunk(params) {
        return await this.quiet(false, async ()=>{
            const scopeId = this.store.writeScope(params.writeId);
            if (!scopeId || !this.owns(scopeId)) {
                await this.store.abort(params.writeId);
                return false;
            }
            try {
                const written = await this.store.write(params.writeId, params.offset, params.dataBase64);
                if (!this.owns(scopeId)) {
                    await this.store.abort(params.writeId);
                    return false;
                }
                return written;
            } catch  {
                await this.store.abort(params.writeId);
                return false;
            }
        });
    }
    async commitWrite(params) {
        return await this.quiet(false, async ()=>{
            const scopeId = this.store.writeScope(params.writeId);
            if (!scopeId || !this.owns(scopeId)) {
                await this.store.abort(params.writeId);
                return false;
            }
            try {
                const committed = await this.store.commit(params.writeId);
                if (!this.owns(scopeId)) {
                    await this.store.invalidate(params.writeId);
                    return false;
                }
                return committed;
            } catch  {
                await this.store.invalidate(params.writeId);
                return false;
            }
        });
    }
    async abortWrite(params) {
        await this.quiet(undefined, async ()=>await this.store.abort(params.writeId));
    }
    async dispose() {
        this.disposed = true;
        this.scope = undefined;
        this.stopLaneWatcher?.();
        this.stopLaneWatcher = undefined;
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
        await this.quiet(undefined, async ()=>await this.store.discardPending());
        await this.quiet(undefined, async ()=>await this.store.flushAccesses());
    }
    currentScope() {
        const session = this.account.currentUserSocketSession;
        if (this.disposed || this.barrier.suspended || !session) {
            this.scope = undefined;
            return undefined;
        }
        const trafficLane = this.preferences.trafficLane.value;
        this.watchTrafficLane();
        if (this.scope?.accountId !== session.accountId || this.scope.environment !== session.environment || this.scope.sessionGeneration !== session.sessionGeneration || this.scope.trafficLane !== trafficLane) {
            const namespace = cacheHash(JSON.stringify([
                session.environment,
                session.accountId,
                trafficLane
            ]));
            this.scope = {
                id: (0,external_node_crypto_.randomUUID)(),
                accountId: session.accountId,
                environment: session.environment,
                sessionGeneration: session.sessionGeneration,
                trafficLane,
                namespace
            };
            this.quiet(undefined, async ()=>await this.store.discardPending());
        }
        return this.scope;
    }
    watchTrafficLane() {
        if (this.stopLaneWatcher || this.disposed) {
            return;
        }
        this.stopLaneWatcher = this.preferences.trafficLane.subscribeChanged(()=>{
            if (this.disposed) {
                return;
            }
            // Observe every effective change, including A -> B -> A during an in-flight disk operation.
            this.scope = undefined;
            this.quiet(undefined, async ()=>await this.store.discardPending());
        });
    }
    owns(id) {
        return this.currentScope()?.id === id;
    }
    async quiet(fallback, operation) {
        try {
            return await operation();
        } catch  {
            // Disk, quota and serialization failures only disable the optimization.
            return fallback;
        }
    }
    constructor(){
        this.disposed = false;
    }
}
__decorate([
    inject(AccountShellService),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], FileCacheService.prototype, "account", void 0);
__decorate([
    inject(AccountSessionBarrier),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], FileCacheService.prototype, "barrier", void 0);
__decorate([
    inject(PreferencesShellService),
    __metadata("design:type", typeof Pick === "undefined" ? Object : Pick)
], FileCacheService.prototype, "preferences", void 0);
__decorate([
    inject(FileCacheStore),
    __metadata("design:type", typeof FileCacheStore === "undefined" ? Object : FileCacheStore)
], FileCacheService.prototype, "store", void 0);
FileCacheService = __decorate([
    injectable()
], FileCacheService);

;

export { FileCacheService };
