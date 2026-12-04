import { isStoredAccountRecord } from './modules/codec/utils';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { getNextGeneration } from './utils';
import { selectSlot } from './utils';
import { isLinuxPlaintextPayload } from './modules/cipher/linux-plaintext/utils';
import { AccountCredentialCodec } from './modules/codec/index';
import { AccountCredentialFiles } from './modules/files/index';
import { AccountTracer } from '../tracer/index';
import { AdapterLogger } from '../../../../../../base/logger/index';
import { SerialTask } from '../../../../../../base/serial-task/index';
import { compact as lodash_es_compact } from 'lodash-es';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class EncryptedAccountCredentialStore {
    hasDeferredEncryptedRead() {
        return this.deferredEncryptedRead;
    }
    assertAvailable() {
        this.codec.assertAvailable();
    }
    async load() {
        return await this.queue.run(async ()=>{
            if (await this.files.hasTombstone()) {
                this.deferredEncryptedRead = false;
                try {
                    const reset = await this.files.hasCredentials();
                    await this.files.clear();
                    if (reset) {
                        this.tracer.pushSessionReset({
                            cause: 'store'
                        });
                    }
                } catch  {
                    // The durable SignedOut marker remains authoritative even if orphan
                    // cleanup fails. Never remove it or inspect an older credential slot.
                    try {
                        this.logger.warn('account.credential-store', 'signed-out credential cleanup deferred');
                    } catch  {
                    // Diagnostic output cannot block a session already retired on disk.
                    }
                }
                return null;
            }
            const encryptedHead = await this.files.readHead();
            if (!encryptedHead) {
                this.deferredEncryptedRead = false;
                const reset = await this.files.hasCredentials();
                if (reset) {
                    await this.files.clear();
                    this.tracer.pushSessionReset({
                        cause: 'store',
                        issue: true
                    });
                }
                return null;
            }
            this.assertAvailable();
            if (this.codec.shouldDeferEncryptedRead(encryptedHead)) {
                this.deferredEncryptedRead = true;
                return null;
            }
            const head = this.codec.decodeHead(encryptedHead);
            if (!head) {
                await this.files.clear();
                this.tracer.pushSessionReset({
                    cause: 'store',
                    issue: true
                });
                return null;
            }
            const encryptedSlot = await this.files.readSlot(head.slotIndex);
            if (!encryptedSlot) {
                await this.files.clear();
                this.tracer.pushSessionReset({
                    cause: 'store',
                    issue: true
                });
                return null;
            }
            if (this.codec.shouldDeferEncryptedRead(encryptedSlot)) {
                this.deferredEncryptedRead = true;
                return null;
            }
            const slot = this.codec.decodeSlot(encryptedSlot, head.slotIndex);
            if (!slot || slot.generation !== head.generation) {
                await this.files.clear();
                this.tracer.pushSessionReset({
                    cause: 'store',
                    ...slot === null ? {} : {
                        issue: true
                    }
                });
                return null;
            }
            // Rewrite successfully loaded credentials to the current storage mode and remove the
            // obsolete slot. Same-record migration keeps the existing crash-safe commit ordering.
            if (this.codec.requiresMigration(encryptedSlot)) {
                const written = await this.persist(slot.record, {
                    barrier: false,
                    committedSlot: slot
                });
                await this.files.removeSlot(written === 0 ? 1 : 0);
            } else {
                await this.removeObsoletePlaintext(head.slotIndex);
            }
            this.deferredEncryptedRead = false;
            return slot.record;
        });
    }
    async save(record) {
        if (!isStoredAccountRecord(record)) {
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Internal, 'Refusing to persist an invalid account credential record.');
        }
        await this.queue.run(async ()=>{
            await this.persist(record);
            this.deferredEncryptedRead = false;
        });
    }
    async clear() {
        await this.queue.run(async ()=>{
            await this.files.clear();
            this.deferredEncryptedRead = false;
        });
    }
    /**
   * 必须在串行队列内调用。返回写入的 slot 索引。
   * `barrier` 为 true 时用 SignedOut 屏障包住写入，防止中断后复活旧账号；
   * 改写同一条记录（格式迁移）时不需要屏障。
   */ async persist(record, { barrier = true, committedSlot } = {}) {
        this.assertAvailable();
        const slots = await this.readSlots();
        const generation = getNextGeneration(slots);
        // Migration must never overwrite the authoritative slot before its new head commits.
        // Other ciphers can make stale, higher-generation slots visible again after recovery.
        const index = selectSlot(slots, committedSlot?.index);
        const encoded = this.codec.encode(record, generation, index);
        if (barrier) {
            await this.files.ensureTombstone();
        }
        await this.files.writeSlot(index, encoded.slot);
        await this.files.writeHead(encoded.head);
        await this.removeObsoletePlaintext(index);
        if (barrier) {
            await this.files.removeTombstone();
        }
        return index;
    }
    async removeObsoletePlaintext(committedIndex) {
        if (process.platform !== 'linux' || this.codec.usesLinuxPlaintext()) {
            return;
        }
        const otherIndex = committedIndex === 0 ? 1 : 0;
        const otherPayload = await this.files.readSlot(otherIndex);
        if (otherPayload && isLinuxPlaintextPayload(otherPayload)) {
            await this.files.removeSlot(otherIndex);
        }
        const indexes = [
            0,
            1
        ];
        for (const index of indexes){
            const temporaryPayload = await this.files.readTemporarySlot(index);
            if (temporaryPayload && isLinuxPlaintextPayload(temporaryPayload)) {
                await this.files.removeTemporarySlot(index);
            }
        }
    }
    /**
   * 只服务写入时的 generation / slot 选择。本进程解不开的残留 slot（例如需要已不可用的
   * 旧 cipher）按不存在处理并被覆盖，不能让它把与它无关的保存整个拖垮。
   */ async readSlots() {
        const indexes = [
            0,
            1
        ];
        const slots = await Promise.all(indexes.map(async (index)=>{
            const encrypted = await this.files.readSlot(index);
            if (!encrypted) {
                return null;
            }
            if (!this.codec.canDecode(encrypted)) {
                return null;
            }
            return this.codec.decodeSlot(encrypted, index);
        }));
        return lodash_es_compact(slots);
    }
    constructor(){
        this.deferredEncryptedRead = false;
    }
}
__decorate([
    inject(AccountCredentialCodec),
    __metadata("design:type", typeof AccountCredentialCodec === "undefined" ? Object : AccountCredentialCodec)
], EncryptedAccountCredentialStore.prototype, "codec", void 0);
__decorate([
    inject(AccountCredentialFiles),
    __metadata("design:type", typeof AccountCredentialFiles === "undefined" ? Object : AccountCredentialFiles)
], EncryptedAccountCredentialStore.prototype, "files", void 0);
__decorate([
    inject(AccountTracer),
    __metadata("design:type", typeof AccountTracer === "undefined" ? Object : AccountTracer)
], EncryptedAccountCredentialStore.prototype, "tracer", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], EncryptedAccountCredentialStore.prototype, "logger", void 0);
__decorate([
    inject(SerialTask),
    __metadata("design:type", typeof SerialTask === "undefined" ? Object : SerialTask)
], EncryptedAccountCredentialStore.prototype, "queue", void 0);
EncryptedAccountCredentialStore = __decorate([
    injectable()
], EncryptedAccountCredentialStore);

;

export { EncryptedAccountCredentialStore };
