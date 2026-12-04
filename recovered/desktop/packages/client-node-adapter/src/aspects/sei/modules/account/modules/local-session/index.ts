import { ACCOUNT_LOCAL_SESSION_LOG_CATEGORY } from './consts';
import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../platform-interface/contract/base';
import { AccountConfig } from '../configuration/index';
import { EncryptedAccountCredentialStore } from '../credential-store/index';
import { ElectronAccountWebSession } from './modules/web-session/index';
import { AdapterLogger } from '../../../../../../base/logger/index';
import { FileCacheStore } from '../../../../../../modules/file-cache/index';
import { AccountTracer } from '../tracer/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';













class AccountLocalSession {
    async initialize() {
        let restoreStage = 'web_cookie_cleanup';
        try {
            // CookieJar contents are never account authority, including old mirrored sessions.
            const removed = await this.web.clear();
            restoreStage = 'credential_load';
            const record = await this.store.load();
            if (removed > 0) {
                this.logger.info(ACCOUNT_LOCAL_SESSION_LOG_CATEGORY, `cleared ${removed} legacy auth cookie(s) from the Web runtime`);
                if (!record) {
                    this.tracer.pushSessionReset({
                        cause: 'sync'
                    });
                }
            }
            if (record && record.environment !== this.config.current.environment) {
                restoreStage = 'environment_retirement';
                await this.store.clear();
                await this.clearFileCache();
                this.tracer.pushSessionReset({
                    cause: 'env'
                });
                return null;
            }
            if (!record) {
                await this.clearFileCache();
            }
            return record;
        } catch (error) {
            this.tracer.pushSessionRestoreFailed({
                restore_stage: restoreStage,
                code: interface_error_InterfaceError(error).code
            });
            throw error;
        }
    }
    async commit(record, previous, onRollbackFailure) {
        try {
            await this.web.clear();
            await this.store.save(record);
            if (previous && (previous.environment !== record.environment || previous.user.id !== record.user.id)) {
                await this.clearFileCache();
            }
        } catch (error) {
            await this.rollback(previous, onRollbackFailure);
            throw interface_error_InterfaceError(error, 'The account credentials could not be persisted.');
        }
    }
    async clear() {
        await this.clearFileCache();
        await this.store.clear();
        await this.web.clear();
    }
    hasDeferredCredentials() {
        return this.store.hasDeferredEncryptedRead();
    }
    async clearFileCache() {
        try {
            await this.fileCache.clear();
        } catch  {
        // Cache cleanup cannot prevent credential retirement or a successful login.
        }
    }
    async rollback(record, onFailure) {
        try {
            if (record) {
                await this.store.save(record);
            } else {
                await this.store.clear();
            }
        } catch  {
            await onFailure();
            throw interface_error_InterfaceError(base_InterfaceErrorCode.Unavailable, 'The account credential transaction could not be rolled back safely.');
        }
    }
}
__decorate([
    inject(AccountConfig),
    __metadata("design:type", typeof AccountConfig === "undefined" ? Object : AccountConfig)
], AccountLocalSession.prototype, "config", void 0);
__decorate([
    inject(EncryptedAccountCredentialStore),
    __metadata("design:type", typeof EncryptedAccountCredentialStore === "undefined" ? Object : EncryptedAccountCredentialStore)
], AccountLocalSession.prototype, "store", void 0);
__decorate([
    inject(ElectronAccountWebSession),
    __metadata("design:type", typeof ElectronAccountWebSession === "undefined" ? Object : ElectronAccountWebSession)
], AccountLocalSession.prototype, "web", void 0);
__decorate([
    inject(AdapterLogger),
    __metadata("design:type", typeof AdapterLogger === "undefined" ? Object : AdapterLogger)
], AccountLocalSession.prototype, "logger", void 0);
__decorate([
    inject(FileCacheStore),
    __metadata("design:type", typeof FileCacheStore === "undefined" ? Object : FileCacheStore)
], AccountLocalSession.prototype, "fileCache", void 0);
__decorate([
    inject(AccountTracer),
    __metadata("design:type", typeof AccountTracer === "undefined" ? Object : AccountTracer)
], AccountLocalSession.prototype, "tracer", void 0);
AccountLocalSession = __decorate([
    injectable()
], AccountLocalSession);

;

export { AccountLocalSession };
