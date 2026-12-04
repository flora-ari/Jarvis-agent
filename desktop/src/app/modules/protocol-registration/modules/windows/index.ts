import { createWindowsProtocolCommand } from './utils';
import { resolvePublicExecutable } from '../../../../../utils/public-executable';
import { deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT } from '../../../../../consts/deep-link';
import { promises_ } from '../../../../../../packages/client-node-adapter/src/aspects/sei/modules/preferences/modules/runtime/index';
import { validateRegistrySnapshot } from './utils';
import { createProtocolFailure } from '../command/utils';
import { registrySnapshotHasValue } from './utils';
import { parseWindowsRegistryKey } from './utils';
import { DesktopConfiguration } from '../../../configuration/index';
import { ProtocolCommand } from '../command/index';
import { SelectedDesktopPlatform } from '../../../../platforms/win32/index';
import * as external_node_path_ from 'node:path';
import * as external_node_os_namespaceObject from 'node:os';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';















class WindowsProtocolRegistration {
    getOwner() {
        const application = this.configuration.application;
        return createWindowsProtocolCommand(resolvePublicExecutable(), application.isPackaged ? undefined : application.getAppPath(), this.configuration.current.launchOptions);
    }
    async capture(scheme, preserveCurrentOwner = false) {
        const key = this.key(scheme);
        const keys = await this.commands.run('reg.exe', [
            'query',
            'HKCU\\Software\\Classes'
        ], {
            phase: 'protocol_capture',
            operation: 'registry_query'
        });
        const fullKey = key.replace(/^HKCU/u, 'HKEY_CURRENT_USER').toLowerCase();
        const exists = keys?.split(/\r?\n/u).some((line)=>line.trim().toLowerCase() === fullKey);
        if (!exists) {
            return {
                kind: 'windows',
                registry: null
            };
        }
        if (this.configuration.current.launchOptions.isDevelopment) {
            const currentOwner = await this.readOwner(scheme);
            if (currentOwner?.includes(deep_link_DESKTOP_PROTOCOL_CALLBACK_ARGUMENT) && (!preserveCurrentOwner || currentOwner !== this.getOwner())) {
                // A dev handler without a live journal is not a durable association to revive.
                return {
                    kind: 'windows',
                    registry: null
                };
            }
        }
        const directory = await (0,promises_.mkdtemp)((0,external_node_path_.join)((0,external_node_os_namespaceObject.tmpdir)(), 'today-protocol-'));
        try {
            const path = (0,external_node_path_.join)(directory, 'association.reg');
            await this.commands.run('reg.exe', [
                'export',
                key,
                path,
                '/y'
            ], {
                phase: 'protocol_capture',
                operation: 'registry_export'
            });
            const buffer = await (0,promises_.readFile)(path);
            const registry = buffer.toString('base64');
            validateRegistrySnapshot(registry, scheme);
            return {
                kind: 'windows',
                registry
            };
        } finally{
            await (0,promises_.rm)(directory, {
                recursive: true,
                force: true
            });
        }
    }
    async register(scheme) {
        const key = this.key(scheme);
        const owner = this.getOwner();
        // Write the ownership value first so a partial write remains eligible for rollback.
        await this.commands.run('reg.exe', [
            'add',
            `${key}\\shell\\open\\command`,
            '/ve',
            '/t',
            'REG_SZ',
            '/d',
            owner,
            '/f'
        ], {
            phase: 'protocol_register',
            operation: 'registry_add'
        });
        await this.commands.run('reg.exe', [
            'add',
            key,
            '/v',
            'URL Protocol',
            '/t',
            'REG_SZ',
            '/d',
            '',
            '/f'
        ], {
            phase: 'protocol_register',
            operation: 'registry_add'
        });
        const current = await this.readOwner(scheme, 'protocol_verify');
        if (current !== owner) {
            throw createProtocolFailure(undefined, 'The Windows protocol handler could not be registered.', 'protocol_verify');
        }
        // A user-selected ProgID takes precedence over the direct scheme registration.
        const choice = await this.readValue(`HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\${scheme}\\UserChoice`, 'ProgId', 'protocol_verify');
        if (choice && choice.toLowerCase() !== scheme.toLowerCase()) {
            const effective = await this.readValue(`HKEY_CLASSES_ROOT\\${choice}\\shell\\open\\command`, '', 'protocol_verify');
            if (effective !== owner) {
                throw createProtocolFailure(undefined, 'Windows has selected another application for Today links. Select this Today application in Default apps and retry.', 'protocol_verify');
            }
        }
    }
    async restore(record) {
        if (record.previous.kind !== 'windows') {
            throw new Error('The saved protocol registration platform does not match.');
        }
        if (await this.readOwner(record.scheme, 'protocol_rollback') !== record.owner) {
            return;
        }
        const key = this.key(record.scheme);
        const registry = record.previous.registry;
        const snapshot = registry === null ? null : validateRegistrySnapshot(registry, record.scheme);
        // A new per-user key can be removed atomically to reveal a system installation.
        if (snapshot === null) {
            await this.commands.run('reg.exe', [
                'delete',
                key,
                '/f'
            ], {
                phase: 'protocol_rollback',
                operation: 'registry_delete'
            });
            return;
        }
        const directory = await (0,promises_.mkdtemp)((0,external_node_path_.join)((0,external_node_os_namespaceObject.tmpdir)(), 'today-protocol-restore-'));
        try {
            const path = (0,external_node_path_.join)(directory, 'association.reg');
            await (0,promises_.writeFile)(path, snapshot, {
                mode: 384
            });
            // Keep our command in place until import succeeds, so failure remains retryable.
            if (!registrySnapshotHasValue(snapshot, record.scheme, '', '"URL Protocol"')) {
                await this.commands.run('reg.exe', [
                    'delete',
                    key,
                    '/v',
                    'URL Protocol',
                    '/f'
                ], {
                    phase: 'protocol_rollback',
                    operation: 'registry_delete'
                }, true);
            }
            await this.commands.run('reg.exe', [
                'import',
                path
            ], {
                phase: 'protocol_rollback',
                operation: 'registry_import'
            });
            if (!registrySnapshotHasValue(snapshot, record.scheme, '\\shell\\open\\command', '@')) {
                await this.commands.run('reg.exe', [
                    'delete',
                    `${key}\\shell\\open\\command`,
                    '/ve',
                    '/f'
                ], {
                    phase: 'protocol_rollback',
                    operation: 'registry_delete'
                }, true);
            }
        } finally{
            await (0,promises_.rm)(directory, {
                recursive: true,
                force: true
            });
        }
    }
    async readOwner(scheme, phase = 'protocol_capture') {
        return await this.readValue(`HKEY_CURRENT_USER\\Software\\Classes\\${scheme}\\shell\\open\\command`, '', phase);
    }
    async readValue(key, valueName = '', phase = 'protocol_capture') {
        try {
            const { hive, subkey } = parseWindowsRegistryKey(key);
            if (typeof this.platform.readWindowsRegistryString !== 'function') {
                throw new Error('The Windows native registry reader is unavailable.');
            }
            return this.platform.readWindowsRegistryString(hive, subkey, valueName);
        } catch (error) {
            throw createProtocolFailure(error, 'The Windows protocol handler could not be verified.', phase, 'registry_query');
        }
    }
    key(scheme) {
        return `HKCU\\Software\\Classes\\${scheme}`;
    }
}
__decorate([
    inject(DesktopConfiguration),
    __metadata("design:type", typeof DesktopConfiguration === "undefined" ? Object : DesktopConfiguration)
], WindowsProtocolRegistration.prototype, "configuration", void 0);
__decorate([
    inject(ProtocolCommand),
    __metadata("design:type", typeof ProtocolCommand === "undefined" ? Object : ProtocolCommand)
], WindowsProtocolRegistration.prototype, "commands", void 0);
__decorate([
    inject(SelectedDesktopPlatform),
    __metadata("design:type", typeof IDesktopPlatform === "undefined" ? Object : IDesktopPlatform)
], WindowsProtocolRegistration.prototype, "platform", void 0);
WindowsProtocolRegistration = __decorate([
    injectable()
], WindowsProtocolRegistration);

;

export { WindowsProtocolRegistration };
