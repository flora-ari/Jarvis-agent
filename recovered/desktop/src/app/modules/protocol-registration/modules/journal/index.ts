import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { createProtocolFailure } from '../command/utils';
import { parseProtocolJournal } from './utils';
import { DesktopConfiguration } from '../../../configuration/index';
import * as external_node_crypto_ from 'node:crypto';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class ProtocolRegistrationJournalStore {
    async read() {
        let content;
        try {
            content = await (0,promises_.readFile)(this.path, 'utf8');
        } catch (error) {
            if (error.code === 'ENOENT') {
                return null;
            }
            throw createProtocolFailure(error, 'The saved development protocol registration could not be read.', 'protocol_journal_read');
        }
        try {
            return parseProtocolJournal(content);
        } catch (error) {
            throw createProtocolFailure(error, 'The saved development protocol registration is invalid.', 'protocol_journal_read', undefined, undefined, {
                result: 'invalid'
            });
        }
    }
    async write(journal) {
        try {
            const path = this.path;
            const temporary = `${path}.${(0,external_node_crypto_.randomUUID)()}.tmp`;
            await (0,promises_.mkdir)((0,external_node_path_.dirname)(path), {
                recursive: true,
                mode: 448
            });
            try {
                await (0,promises_.writeFile)(temporary, JSON.stringify(journal), {
                    flag: 'wx',
                    mode: 384
                });
                // Publish without replacing another concurrently starting dev instance's lease.
                await (0,promises_.link)(temporary, path);
            } finally{
                await (0,promises_.rm)(temporary, {
                    force: true
                });
            }
        } catch (error) {
            throw createProtocolFailure(error, 'The development protocol registration recovery information could not be saved.', 'protocol_journal_write');
        }
    }
    async clear() {
        try {
            await (0,promises_.rm)(this.path, {
                force: true
            });
        } catch (error) {
            throw createProtocolFailure(error, 'The restored development protocol registration recovery information could not be removed.', 'protocol_recovery');
        }
    }
    assertInactive(pid) {
        try {
            process.kill(pid, 0);
        } catch (error) {
            if (error.code === 'ESRCH') {
                return;
            }
            throw createProtocolFailure(error, 'The previous development protocol owner could not be checked.', 'protocol_journal_owner');
        }
        throw createProtocolFailure(undefined, 'Another Today development instance owns the protocol handlers. Close it before starting this instance.', 'protocol_journal_owner');
    }
    get path() {
        return (0,external_node_path_.join)(this.configuration.application.getPath('appData'), 'TodayDesktopProtocolRegistration', 'development.json');
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], ProtocolRegistrationJournalStore.prototype, "configuration", void 0);
ProtocolRegistrationJournalStore = __decorate([
    injectable()
], ProtocolRegistrationJournalStore);

;

export { ProtocolRegistrationJournalStore };
