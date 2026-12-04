import { validateDesktopFileName } from './utils';
import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { createProtocolFailure } from '../command/utils';
import { removeMimeAssociation } from './utils';
import { DesktopConfiguration } from '../../../configuration/index';
import { ProtocolCommand } from '../command/index';
import * as external_node_path_ from 'node:path';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';











class LinuxProtocolRegistration {
    getOwner() {
        return validateDesktopFileName(this.configuration.linuxProtocolDesktopFileName);
    }
    async capture(scheme, preserveCurrentOwner = false) {
        const desktopFile = await this.readOwner(scheme);
        // A newly published .desktop entry may already be selected by MIME fallback.
        if (!preserveCurrentOwner && this.configuration.current.launchOptions.isDevelopment && desktopFile === this.getOwner()) {
            return {
                kind: 'linux',
                desktopFile: null
            };
        }
        return {
            kind: 'linux',
            desktopFile
        };
    }
    async register(scheme) {
        const owner = this.getOwner();
        const dataDirectory = this.dataDirectory();
        const path = (0,external_node_path_.join)(dataDirectory, 'applications', owner);
        let entry;
        try {
            entry = await (0,promises_.readFile)(path, 'utf8');
        } catch (error) {
            throw createProtocolFailure(error, 'The Linux protocol desktop entry could not be read.', 'protocol_register', 'desktop_entry_read');
        }
        if (!entry.split(/\r?\n/u).some((line)=>line.startsWith('MimeType=') && line.slice(9).split(';').includes(`x-scheme-handler/${scheme}`))) {
            throw createProtocolFailure(undefined, 'The Linux desktop entry does not declare the Today protocol.', 'protocol_verify');
        }
        // Portals enumerate MIME associations separately from the default application.
        await this.refreshDesktopDatabase('protocol_register');
        await this.commands.run('xdg-mime', [
            'default',
            owner,
            `x-scheme-handler/${scheme}`
        ], {
            phase: 'protocol_register',
            operation: 'xdg_mime_default'
        });
        if (await this.readOwner(scheme, 'protocol_verify') !== owner) {
            throw createProtocolFailure(undefined, 'The Linux desktop did not select Today as the protocol handler.', 'protocol_verify');
        }
    }
    async restore(record) {
        if (record.previous.kind !== 'linux') {
            throw new Error('The saved protocol registration platform does not match.');
        }
        if (await this.readOwner(record.scheme, 'protocol_rollback') !== record.owner) {
            return;
        }
        const previous = record.previous.desktopFile;
        if (previous) {
            await this.commands.run('xdg-mime', [
                'default',
                validateDesktopFileName(previous),
                `x-scheme-handler/${record.scheme}`
            ], {
                phase: 'protocol_rollback',
                operation: 'xdg_mime_default'
            });
            if (await this.readOwner(record.scheme, 'protocol_rollback') !== previous) {
                throw createProtocolFailure(undefined, 'The previous Linux protocol handler could not be restored.', 'protocol_rollback');
            }
            if (previous !== record.owner && record.owner.endsWith('.protocol.desktop')) {
                await this.removeAssociation(record.scheme, validateDesktopFileName(record.owner));
            }
            return;
        }
        await this.removeAssociation(record.scheme, validateDesktopFileName(record.owner));
    }
    async readOwner(scheme, phase = 'protocol_capture') {
        const value = (await this.commands.run('xdg-mime', [
            'query',
            'default',
            `x-scheme-handler/${scheme}`
        ], {
            phase,
            operation: 'xdg_mime_query'
        }))?.trim();
        if (!value) {
            return null;
        }
        return validateDesktopFileName(value);
    }
    dataDirectory() {
        const configured = this.configuration.environment['XDG_DATA_HOME'];
        if (configured && (0,external_node_path_.isAbsolute)(configured)) {
            return configured;
        }
        return (0,external_node_path_.join)(this.configuration.application.getPath('home'), '.local', 'share');
    }
    async refreshDesktopDatabase(phase) {
        await this.commands.run('update-desktop-database', [
            (0,external_node_path_.join)(this.dataDirectory(), 'applications')
        ], {
            phase,
            operation: 'update_desktop_database'
        });
    }
    async removeAssociation(scheme, owner) {
        const configured = this.configuration.environment['XDG_CONFIG_HOME'];
        const configDirectory = configured && (0,external_node_path_.isAbsolute)(configured) ? configured : (0,external_node_path_.join)(this.configuration.application.getPath('home'), '.config');
        const directories = [
            configDirectory,
            (0,external_node_path_.join)(this.dataDirectory(), 'applications')
        ];
        for (const directory of directories){
            let names;
            try {
                names = await (0,promises_.readdir)(directory);
            } catch (error) {
                if (error.code === 'ENOENT') {
                    continue;
                }
                throw createProtocolFailure(error, 'The previous Linux protocol handler could not be restored.', 'protocol_rollback');
            }
            for (const name of names.filter((value)=>/^(?:[a-zA-Z0-9_-]+-)?mimeapps\.list$/u.test(value))){
                const path = (0,external_node_path_.join)(directory, name);
                const content = await (0,promises_.readFile)(path, 'utf8');
                const next = removeMimeAssociation(content, `x-scheme-handler/${scheme}`, owner);
                if (next !== content) {
                    await (0,promises_.writeFile)(path, next);
                }
            }
        }
        // Stop the hidden dev entry from becoming the fallback for an unclaimed scheme.
        if (owner.endsWith('.protocol.desktop')) {
            const path = (0,external_node_path_.join)(this.dataDirectory(), 'applications', owner);
            try {
                const entry = await (0,promises_.readFile)(path, 'utf8');
                const next = entry.replace(/^MimeType=(.*)$/mu, (_line, values)=>{
                    return `MimeType=${values.split(';').filter((value)=>value && value !== `x-scheme-handler/${scheme}`).join(';')};`;
                });
                await (0,promises_.writeFile)(path, next);
                await this.refreshDesktopDatabase('protocol_rollback');
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    throw createProtocolFailure(error, 'The temporary Linux protocol handler could not be removed.', 'protocol_rollback');
                }
            }
        }
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], LinuxProtocolRegistration.prototype, "configuration", void 0);
__decorate([
    inject(ProtocolCommand),
    __metadata("design:type", typeof ProtocolCommand === "undefined" ? Object : ProtocolCommand)
], LinuxProtocolRegistration.prototype, "commands", void 0);
LinuxProtocolRegistration = __decorate([
    injectable()
], LinuxProtocolRegistration);

;

export { LinuxProtocolRegistration };
