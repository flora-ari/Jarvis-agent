import { createProtocolFailure } from './modules/command/utils';
import { reportClientNodeStartupIntegrationError } from '../../../../packages/client-node-adapter/src/aspects/sei/modules/logs/modules/startup-failure/startup-integration-error';
import { isAccountAuthorizationUrl } from './utils';
import { DESKTOP_OAUTH_CALLBACK_SCHEME } from '../../../consts/deep-link';
import { resolveDesktopDeepLinkScheme } from '../../../consts/deep-link';
import { DesktopConfiguration } from '../configuration/index';
import { ProtocolRegistrationJournalStore } from './modules/journal/index';
import { WindowsProtocolRegistration } from './modules/windows/index';
import { LinuxProtocolRegistration } from './modules/linux/index';
import { DesktopStartupDiagnostics } from '../startup-diagnostics/index';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';














class DesktopProtocolRegistration {
    /** Recover a crashed dev lease before publishing this launch's Linux desktop entries. */ async recover() {
        await this.serial(async ()=>{
            this.assertOpen();
            if (this.configuration.platform === 'darwin' || !this.configuration.current.launchOptions.isDevelopment) {
                return;
            }
            try {
                const previous = await this.journalStore.read();
                if (!previous) {
                    return;
                }
                this.journalStore.assertInactive(previous.pid);
                await this.restore(previous.records);
                await this.journalStore.clear();
            } catch (error) {
                throw createProtocolFailure(error, 'The previous development protocol registration could not be recovered.', 'protocol_recovery');
            }
        });
    }
    async prepare() {
        await this.serial(async ()=>{
            this.assertOpen();
            if (this.startupRegistrationSkipped) {
                return;
            }
            try {
                await this.prepareRegistration();
            } catch (error) {
                if (this.configuration.platform !== 'linux') {
                    throw error;
                }
                // Keep capture/rollback and explicit browser authorization semantics intact.
                // Missing desktop integration must not prevent the application from opening.
                this.startupRegistrationSkipped = true;
                this.reportRegistrationError(error);
            }
        });
    }
    async reportRegistrationError(error) {
        try {
            await reportClientNodeStartupIntegrationError(this.configuration.logsConfig, 'linux_protocol_registration', createProtocolFailure(error, 'Linux protocol registration was skipped.', 'protocol_register'), this.startupDiagnostics.attemptId);
        } catch  {
        // Logging is best effort and does not change the registration or launch outcome.
        }
    }
    async registerForAuthorization(url) {
        if (!isAccountAuthorizationUrl(url)) {
            return;
        }
        await this.serial(async ()=>{
            this.assertOpen();
            await this.prepareRegistration();
            if (this.configuration.platform === 'darwin') {
                try {
                    // Claim the shared callback only for an explicit browser sign-in.
                    // Normal macOS sign-in keeps its system authentication session.
                    if (!this.configuration.application.setAsDefaultProtocolClient(DESKTOP_OAUTH_CALLBACK_SCHEME)) {
                        throw new Error('macOS did not register the browser sign-in callback.');
                    }
                } catch (error) {
                    throw createProtocolFailure(error, 'Today could not register its browser sign-in callback. Retry after checking the default application for Today links.', 'protocol_register');
                }
                return;
            }
            const host = this.host;
            let record;
            try {
                record = {
                    scheme: DESKTOP_OAUTH_CALLBACK_SCHEME,
                    owner: host.getOwner(),
                    // A failed handoff must retain this launch's live handler for final restoration.
                    previous: await host.capture(DESKTOP_OAUTH_CALLBACK_SCHEME, true)
                };
            } catch (error) {
                throw createProtocolFailure(error, 'The current browser sign-in callback could not be captured.', 'protocol_capture');
            }
            try {
                await host.register(DESKTOP_OAUTH_CALLBACK_SCHEME);
            } catch (error) {
                const registrationFailure = createProtocolFailure(error, 'Today could not register its browser sign-in callback. Retry after checking the default application for Today links.', 'protocol_register');
                try {
                    await host.restore(record);
                } catch (rollbackError) {
                    throw createProtocolFailure(rollbackError, 'The browser sign-in callback could not be restored after registration failed.', 'protocol_rollback', undefined, undefined, {
                        cause: registrationFailure
                    });
                }
                throw registrationFailure;
            }
        });
        this.assertOpen();
    }
    async dispose() {
        this.disposed = true;
        await this.serial(async ()=>{
            if (this.configuration.platform === 'darwin' || !this.configuration.current.launchOptions.isDevelopment) {
                return;
            }
            const journal = this.ownedJournal ?? await this.journalStore.read();
            if (!journal) {
                return;
            }
            if (!this.ownedJournal) {
                this.journalStore.assertInactive(journal.pid);
            }
            await this.restore(journal.records);
            await this.journalStore.clear();
            this.ownedJournal = undefined;
            this.prepared = false;
            this.configuration.application.removeListener('before-quit', this.handleBeforeQuit);
        });
    }
    async prepareRegistration() {
        if (this.prepared) {
            return;
        }
        const { application, current, platform } = this.configuration;
        const schemes = [
            resolveDesktopDeepLinkScheme(current.buildEnvironment, current.releaseRegion),
            DESKTOP_OAUTH_CALLBACK_SCHEME
        ];
        if (platform === 'darwin') {
            try {
                application.setAsDefaultProtocolClient(schemes[0]);
            } catch (error) {
                throw createProtocolFailure(error, 'The Today protocol handler could not be registered.', 'protocol_register');
            }
            this.prepared = true;
            return;
        }
        if (platform === 'win32' && application.isPackaged && !current.launchOptions.isDevelopment) {
            // NSIS owns installed associations. Claim the shared Account callback only
            // when authorization needs it, so registry commands cannot prevent launch.
            this.prepared = true;
            return;
        }
        if (current.launchOptions.isDevelopment) {
            const previous = await this.journalStore.read();
            if (previous) {
                this.journalStore.assertInactive(previous.pid);
                throw createProtocolFailure(undefined, 'Restore the previous development protocol registration before preparing desktop integration.', 'protocol_journal_owner');
            }
        }
        const records = [];
        const host = this.host;
        try {
            for (const scheme of schemes){
                records.push({
                    scheme,
                    owner: host.getOwner(),
                    previous: await host.capture(scheme)
                });
            }
        } catch (error) {
            throw createProtocolFailure(error, 'The current Today protocol handlers could not be captured.', 'protocol_capture');
        }
        if (current.launchOptions.isDevelopment) {
            const journal = {
                version: 1,
                pid: process.pid,
                records
            };
            await this.journalStore.write(journal);
            this.ownedJournal = journal;
            application.on('before-quit', this.handleBeforeQuit);
        }
        try {
            for (const scheme of schemes){
                await host.register(scheme);
            }
            this.prepared = true;
        } catch (error) {
            const registrationFailure = createProtocolFailure(error, 'The Today protocol handlers could not be registered. The previous handlers have been restored.', 'protocol_register');
            try {
                await this.restore(records);
            } catch (rollbackError) {
                throw createProtocolFailure(rollbackError, 'The previous Today protocol handlers could not be fully restored. Recovery information has been retained for the next launch.', 'protocol_rollback', undefined, undefined, {
                    cause: registrationFailure
                });
            }
            if (this.ownedJournal) {
                await this.journalStore.clear();
                this.ownedJournal = undefined;
                application.removeListener('before-quit', this.handleBeforeQuit);
            }
            throw registrationFailure;
        }
    }
    async restore(records) {
        const failures = [];
        for (const record of [
            ...records
        ].reverse()){
            try {
                await this.host.restore(record);
            } catch (error) {
                failures.push(error);
            }
        }
        if (failures.length > 0) {
            throw createProtocolFailure(failures[0], 'The previous Today protocol handlers could not be fully restored. Recovery information has been retained for the next launch.', 'protocol_rollback');
        }
    }
    async restoreBeforeQuit() {
        try {
            await this.dispose();
        } catch  {
            console.error('[desktop] development protocol restoration failed; recovery is pending');
        } finally{
            this.configuration.application.removeListener('before-quit', this.handleBeforeQuit);
            this.configuration.application.quit();
        }
    }
    async serial(operation) {
        const previous = this.queue;
        let release;
        this.queue = new Promise((resolve)=>{
            release = resolve;
        });
        await previous;
        try {
            await operation();
        } finally{
            release();
        }
    }
    assertOpen() {
        if (this.quitting || this.disposed) {
            throw new Error('Today is closing and cannot start another browser sign-in.');
        }
    }
    get host() {
        if (this.configuration.platform === 'win32') {
            return this.windows;
        }
        return this.linux;
    }
    constructor(){
        this.prepared = false;
        this.startupRegistrationSkipped = false;
        this.queue = Promise.resolve();
        this.quitting = false;
        this.disposed = false;
        this.handleBeforeQuit = (event)=>{
            event.preventDefault();
            if (this.quitting) {
                return;
            }
            this.quitting = true;
            this.restoreBeforeQuit();
        };
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], DesktopProtocolRegistration.prototype, "configuration", void 0);
__decorate([
    inject(ProtocolRegistrationJournalStore),
    __metadata("design:type", typeof ProtocolRegistrationJournalStore === "undefined" ? Object : ProtocolRegistrationJournalStore)
], DesktopProtocolRegistration.prototype, "journalStore", void 0);
__decorate([
    inject(WindowsProtocolRegistration),
    __metadata("design:type", typeof WindowsProtocolRegistration === "undefined" ? Object : WindowsProtocolRegistration)
], DesktopProtocolRegistration.prototype, "windows", void 0);
__decorate([
    inject(LinuxProtocolRegistration),
    __metadata("design:type", typeof LinuxProtocolRegistration === "undefined" ? Object : LinuxProtocolRegistration)
], DesktopProtocolRegistration.prototype, "linux", void 0);
__decorate([
    inject(DesktopStartupDiagnostics),
    __metadata("design:type", typeof DesktopStartupDiagnostics === "undefined" ? Object : DesktopStartupDiagnostics)
], DesktopProtocolRegistration.prototype, "startupDiagnostics", void 0);
DesktopProtocolRegistration = __decorate([
    injectable()
], DesktopProtocolRegistration);

;

export { DesktopProtocolRegistration };
